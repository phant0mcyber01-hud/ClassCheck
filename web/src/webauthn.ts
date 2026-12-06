import { supabase } from "./supabase";
import { detectPlatform } from "./telemetry";
import type { AttendanceLog, BiometricDevice, EventType } from "./types";

function toBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): ArrayBuffer {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const bin = atob(normalized + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function assertWebAuthnApiSupported(): void {
  if (
    typeof window === "undefined" ||
    !("PublicKeyCredential" in window) ||
    !navigator.credentials ||
    typeof navigator.credentials.create !== "function" ||
    typeof navigator.credentials.get !== "function"
  ) {
    throw new Error("Биометрия (WebAuthn) не поддерживается этим браузером. Используйте Safari на iPhone или Chrome на Android");
  }
}

async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") {
      return true;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return true;
  }
}

function mapWebAuthnDomError(err: unknown, bound: boolean, platformAvailable: boolean): Error {
  const domErr = err as DOMException | Error;
  const name = (domErr as DOMException)?.name ?? "";
  if (name === "NotSupportedError" || name === "SecurityError") {
    return new Error(
      "Face ID / биометрия недоступна в этом режиме браузера. Закройте Частный доступ и откройте сайт по HTTPS в Safari или Chrome",
    );
  }
  if (name === "ConstraintError") {
    return new Error(
      "На iPhone включите Face ID / код-пароль и «Пароли и связка ключей» (Настройки → Apple ID → iCloud)",
    );
  }
  if (name === "InvalidStateError") {
    return new Error("Это устройство уже привязано к учётной записи в базе данных");
  }
  if (name === "NotFoundError") {
    return new Error(
      bound
        ? "Ключ этого телефона не совпадает с ключом в базе. Попросите завуча сбросить устройство в разделе «Сотрудники»"
        : "Устройство ещё не привязано к базе",
    );
  }
  if (name === "NotAllowedError" || name === "AbortError") {
    if (!platformAvailable) {
      return new Error(
        "iPhone не разрешил создание ключа Face ID. Проверьте: 1) открыт обычный Safari (не Частный доступ и не Telegram), 2) включён код-пароль экрана и Face ID, 3) включена «Связка ключей» (Настройки → Apple ID → iCloud → Пароли и связка ключей)",
      );
    }
    return new Error(
      bound
        ? "Проверка Face ID / отпечатка отменена или на этом телефоне отсутствует привязанный ключ"
        : "Привязка Face ID / отпечатка отменена или истекло время ожидания нажатия",
    );
  }
  return new Error(domErr?.message || "Ошибка биометрической проверки");
}

async function invokePasskey<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("webauthn-passkey", { body });
  if (error) {
    let message = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === "function") {
        const parsed = (await ctx.json()) as { message?: string; error?: string };
        if (parsed?.message || parsed?.error) message = parsed.message ?? parsed.error!;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  if (data && typeof data === "object" && "error" in data) {
    const d = data as { error: string; message?: string };
    throw new Error(d.message ?? d.error);
  }
  return data as T;
}

export async function fetchBiometricStatus(): Promise<BiometricDevice[]> {
  const res = await invokePasskey<{ devices: BiometricDevice[] }>({ action: "status" });
  return res.devices ?? [];
}

export interface RegisterOptionsCache {
  challenge: string;
  rp: { id: string; name: string };
  user: { id: string; name: string; displayName: string };
  fetchedAt: number;
}

export interface AuthOptionsCache {
  challenge: string;
  rp_id: string;
  allowCredentials: Array<{ id: string; type: "public-key" }>;
  fetchedAt: number;
}

export interface SignedBiometricAssertion {
  credential_id: string;
  authenticator_data: string;
  client_data_json: string;
  signature: string;
}

const CHALLENGE_PREFETCH_MAX_AGE_MS = 90_000;

export async function prefetchRegisterOptions(): Promise<RegisterOptionsCache> {
  assertWebAuthnApiSupported();
  const rpId = window.location.hostname;
  const options = await invokePasskey<{
    challenge: string;
    rp: { id: string; name: string };
    user: { id: string; name: string; displayName: string };
  }>({
    action: "register_options",
    rp_id: rpId,
  });
  return { ...options, fetchedAt: Date.now() };
}

export async function prefetchAuthOptions(): Promise<AuthOptionsCache> {
  assertWebAuthnApiSupported();
  const rpId = window.location.hostname;
  const opts = await invokePasskey<{
    challenge: string;
    rp_id: string;
    allowCredentials: Array<{ id: string; type: "public-key" }>;
  }>({
    action: "auth_options",
    rp_id: rpId,
  });
  return { ...opts, fetchedAt: Date.now() };
}

export async function registerServerBiometric(
  prefetched?: RegisterOptionsCache | null,
): Promise<BiometricDevice> {
  assertWebAuthnApiSupported();
  const options =
    prefetched && Date.now() - prefetched.fetchedAt < CHALLENGE_PREFETCH_MAX_AGE_MS
      ? prefetched
      : await prefetchRegisterOptions();

  // Вызываем navigator.credentials.create сразу, не тратя user-gesture на лишние await перед ним
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        challenge: fromBase64Url(options.challenge),
        rp: { id: options.rp.id, name: options.rp.name },
        user: {
          id: new TextEncoder().encode(options.user.id),
          name: options.user.name,
          displayName: options.user.displayName,
        },
        pubKeyCredParams: [
          { alg: -7, type: "public-key" },
          { alg: -257, type: "public-key" },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        attestation: "none",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    const available = await isPlatformAuthenticatorAvailable();
    throw mapWebAuthnDomError(err, false, available);
  }

  if (!cred) throw new Error("Не удалось создать биометрический ключ устройства");
  const resp = cred.response as AuthenticatorAttestationResponse;

  const verifyRes = await invokePasskey<{ ok: true; device: BiometricDevice }>({
    action: "register_verify",
    credential_id: toBase64Url(cred.rawId),
    client_data_json: toBase64Url(resp.clientDataJSON),
    attestation_object: toBase64Url(resp.attestationObject),
    device_label: detectPlatform(),
  });

  return verifyRes.device;
}

export async function signBiometricAssertion(
  prefetched?: AuthOptionsCache | null,
): Promise<SignedBiometricAssertion> {
  assertWebAuthnApiSupported();
  const opts =
    prefetched && Date.now() - prefetched.fetchedAt < CHALLENGE_PREFETCH_MAX_AGE_MS
      ? prefetched
      : await prefetchAuthOptions();

  // Вызываем navigator.credentials.get сразу в момент клика (критично для iOS Safari)
  let assertion: PublicKeyCredential | null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: fromBase64Url(opts.challenge),
        rpId: opts.rp_id,
        allowCredentials: opts.allowCredentials.map((c) => ({
          id: fromBase64Url(c.id),
          type: "public-key",
          transports: ["internal"],
        })),
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    const available = await isPlatformAuthenticatorAvailable();
    throw mapWebAuthnDomError(err, true, available);
  }

  if (!assertion) throw new Error("Биометрическая проверка не пройдена");
  const resp = assertion.response as AuthenticatorAssertionResponse;
  return {
    credential_id: toBase64Url(assertion.rawId),
    authenticator_data: toBase64Url(resp.authenticatorData),
    client_data_json: toBase64Url(resp.clientDataJSON),
    signature: toBase64Url(resp.signature),
  };
}

export async function verifyServerBiometricOnly(
  prefetched?: AuthOptionsCache | null,
): Promise<{ device_label: string }> {
  const signed = await signBiometricAssertion(prefetched);
  return invokePasskey<{ ok: true; device_label: string }>({
    action: "verify_only",
    ...signed,
  });
}

export async function submitVerifiedCheckIn(
  eventType: EventType,
  lat: number,
  lng: number,
  signed: SignedBiometricAssertion,
): Promise<{ log: AttendanceLog; device_label: string }> {
  return invokePasskey<{ ok: true; log: AttendanceLog; device_label: string }>({
    action: "verify_and_checkin",
    event_type: eventType,
    lat,
    lng,
    is_mocked: false,
    ...signed,
  });
}

export async function checkInWithServerBiometric(
  eventType: EventType,
  lat: number,
  lng: number,
  prefetched?: AuthOptionsCache | null,
): Promise<{ log: AttendanceLog; device_label: string }> {
  const signed = await signBiometricAssertion(prefetched);
  return submitVerifiedCheckIn(eventType, lat, lng, signed);
}

export async function resetUserBiometricDevice(userId?: string): Promise<void> {
  await invokePasskey<{ ok: true }>({
    action: "reset_device",
    ...(userId ? { user_id: userId } : {}),
  });
}
