export type Role = "teacher" | "admin" | "developer";
export type EventType = "check_in" | "check_out";
export type PresenceStatus = "in_school" | "late" | "absent" | "finished";
export type TelemetryLevel = "info" | "action" | "warn" | "error";
export type RequestType = "manual_checkin" | "late_reason" | "absence_notice";
export type RequestSubKind = "absent" | "later" | "gps_issue" | "face_issue";
export type RequestStatus = "pending" | "approved" | "rejected";

export interface School {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  geofence_polygon?: [number, number][] | null;
  work_start_time: string;
  check_in_from?: string | null;
  work_end_time?: string | null;
  timezone: string;
}

export interface SchoolBranch {
  id: string;
  school_id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
  geofence_polygon?: [number, number][] | null;
  is_active: boolean;
  created_at: string;
}

export interface AttendanceRequest {
  id: string;
  user_id: string;
  school_id: string;
  request_type: RequestType;
  sub_kind: RequestSubKind | null;
  target_date: string;
  target_time: string | null;
  reason: string;
  comment: string | null;
  status: RequestStatus;
  admin_comment: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  school_id: string | null;
  full_name: string;
  email: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface AttendanceLog {
  id: string;
  user_id: string;
  event_type: EventType;
  server_timestamp: string;
  client_lat: number | null;
  client_lng: number | null;
  distance_to_school: number | null;
  branch_id?: string | null;
  is_manual: boolean;
  is_annulled: boolean;
  biometric_verified?: boolean;
  credential_id?: string | null;
  edited_by: string | null;
  edit_reason: string | null;
  edited_at: string | null;
  created_at: string;
}

export interface BiometricDevice {
  id: string;
  user_id: string;
  school_id?: string;
  credential_id: string;
  device_label: string;
  rp_id: string;
  created_at: string;
  last_used_at: string | null;
}

export interface FaceProfile {
  id: string;
  user_id: string;
  school_id?: string;
  device_label: string;
  registered_by?: string | null;
  created_at: string;
  updated_at: string;
  last_used_at: string | null;
}

export interface LogHistory {
  id: string;
  log_id: string;
  action: "create" | "update" | "annul";
  old_timestamp: string | null;
  new_timestamp: string | null;
  old_event_type: EventType | null;
  new_event_type: EventType | null;
  reason: string;
  edited_by: string;
  edited_at: string;
}

export interface PresenceRow {
  user_id: string;
  full_name: string;
  role: Role;
  status: PresenceStatus;
  first_in: string | null;
  last_out: string | null;
  last_event: EventType | null;
  is_late: boolean;
}

export interface TimesheetRow {
  user_id: string;
  full_name: string;
  work_date: string;
  first_in: string | null;
  last_out: string | null;
  worked_minutes: number;
  has_manual: boolean;
}

export interface TelemetryLog {
  id: string;
  user_id: string | null;
  school_id: string | null;
  user_name: string | null;
  user_email: string | null;
  user_role: string | null;
  level: TelemetryLevel;
  event_name: string;
  message: string | null;
  platform: string | null;
  device_info: string | null;
  route: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const EDIT_REASONS = ["Забыл телефон", "Разрядился аккумулятор", "Сбой датчика GPS"];
