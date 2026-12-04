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

async function assertPlatformBiometricSupported(): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("PublicKeyCredential" in window) ||
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function"
  ) {
    throw new Error("Биометрия (WebAuthn) не поддерживается этим браузером. Используйте Safari на iPhone или Chrome на Android");
  }
  const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  if (!available) {
    throw new Error(
      "На этом устройстве не настроена биометрия (Face ID / Touch ID / отпечаток) или код-пароль экрана. Включите защиту экрана в настройках телефона",
    );
  }
}

function mapWebAuthnDomError(err: unknown, bound: boolean): Error {
  const domErr = err as DOMException | Error;
  const name = (domErr as DOMException)?.name ?? "";
  if (name === "NotSupportedError" || name === "SecurityError") {
    return new Error(
      "Face ID / биометрия недоступна в этом режиме браузера. Закройте приватный режим и откройте сайт по HTTPS в Safari или Chrome",
    );
  }
  if (name === "ConstraintError") {
    return new Error("Включите Face ID / отпечаток или код-пароль экрана в настройках телефона");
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
    return new Error(
      bound
        ? "Проверка Face ID / отпечатка отменена или на этом телефоне отсутствует привязанный ключ"
        : "Привязка Face ID / отпечатка отменена",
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

export async function registerServerBiometric(): Promise<BiometricDevice> {
  await assertPlatformBiometricSupported();
  const rpId = window.location.hostname;
  const options = await invokePasskey<{
    challenge: string;
    rp: { id: string; name: string };
    user: { id: string; name: string; displayName: string };
  }>({
    action: "register_options",
    rp_id: rpId,
  });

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
    throw mapWebAuthnDomError(err, false);
  }

  if (!cred) throw new Error("Не удалось создать биометрический ключ устройства");
  const resp = cred.response as AuthenticatorAttestationResponse & {
    getPublicKey?: () => ArrayBuffer | null;
    getPublicKeyAlgorithm?: () => number;
  };

  let publicKeySpki = "";
  let publicKeyAlg = -7;
  if (typeof resp.getPublicKey === "function") {
    const spkiBuf = resp.getPublicKey();
    if (spkiBuf) publicKeySpki = toBase64Url(spkiBuf);
  }
  if (typeof resp.getPublicKeyAlgorithm === "function") {
    publicKeyAlg = resp.getPublicKeyAlgorithm();
  }

  const verifyRes = await invokePasskey<{ ok: true; device: BiometricDevice }>({
    action: "register_verify",
    credential_id: toBase64Url(cred.rawId),
    client_data_json: toBase64Url(resp.clientDataJSON),
    attestation_object: toBase64Url(resp.attestationObject),
    public_key_spki: publicKeySpki,
    public_key_alg: publicKeyAlg,
    device_label: detectPlatform(),
  });

  return verifyRes.device;
}

async function signChallengeWithDevice(): Promise<{
  credential_id: string;
  authenticator_data: string;
  client_data_json: string;
  signature: string;
}> {
  await assertPlatformBiometricSupported();
  const rpId = window.location.hostname;
  const opts = await invokePasskey<{
    challenge: string;
    rp_id: string;
    allowCredentials: Array<{ id: string; type: "public-key" }>;
  }>({
    action: "auth_options",
    rp_id: rpId,
  });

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
    throw mapWebAuthnDomError(err, true);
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

export async function verifyServerBiometricOnly(): Promise<{ device_label: string }> {
  const signed = await signChallengeWithDevice();
  return invokePasskey<{ ok: true; device_label: string }>({
    action: "verify_only",
    ...signed,
  });
}

export async function checkInWithServerBiometric(
  eventType: EventType,
  lat: number,
  lng: number,
): Promise<{ log: AttendanceLog; device_label: string }> {
  const signed = await signChallengeWithDevice();
  return invokePasskey<{ ok: true; log: AttendanceLog; device_label: string }>({
    action: "verify_and_checkin",
    event_type: eventType,
    lat,
    lng,
    is_mocked: false,
    ...signed,
  });
}

export async function resetUserBiometricDevice(userId?: string): Promise<void> {
  await invokePasskey<{ ok: true }>({
    action: "reset_device",
    ...(userId ? { user_id: userId } : {}),
  });
}
