class School {
  final String id;
  final String name;
  final double latitude;
  final double longitude;
  final int radiusMeters;
  final List<List<double>>? geofencePolygon;

  School({
    required this.id,
    required this.name,
    required this.latitude,
    required this.longitude,
    required this.radiusMeters,
    this.geofencePolygon,
  });

  bool get hasPolygon => geofencePolygon != null && geofencePolygon!.length >= 3;

  static List<List<double>>? _parsePolygon(dynamic raw) {
    if (raw is! List || raw.length < 3) return null;
    final pts = <List<double>>[];
    for (final pt in raw) {
      if (pt is! List || pt.length < 2) return null;
      final lat = (pt[0] as num?)?.toDouble();
      final lng = (pt[1] as num?)?.toDouble();
      if (lat == null || lng == null) return null;
      pts.add([lat, lng]);
    }
    return pts;
  }

  factory School.fromJson(Map<String, dynamic> j) => School(
        id: j['id'] as String,
        name: j['name'] as String,
        latitude: (j['latitude'] as num).toDouble(),
        longitude: (j['longitude'] as num).toDouble(),
        radiusMeters: j['radius_meters'] as int,
        geofencePolygon: _parsePolygon(j['geofence_polygon']),
      );
}

class TodayState {
  /// 'check_in' | 'check_out' | null (отметок сегодня нет)
  final String? lastEvent;
  final DateTime? lastTimestamp;
  final DateTime? firstIn;

  TodayState({this.lastEvent, this.lastTimestamp, this.firstIn});

  bool get isInside => lastEvent == 'check_in';

  factory TodayState.fromJson(Map<String, dynamic>? j) {
    if (j == null) return TodayState();
    DateTime? d(dynamic v) => v == null ? null : DateTime.parse(v as String).toLocal();
    return TodayState(
      lastEvent: j['last_event'] as String?,
      lastTimestamp: d(j['last_timestamp']),
      firstIn: d(j['first_in']),
    );
  }
}

class AttendanceEntry {
  final String id;
  final String eventType;
  final DateTime timestamp;
  final double? distance;
  final bool isManual;
  final String? editReason;

  AttendanceEntry({
    required this.id,
    required this.eventType,
    required this.timestamp,
    this.distance,
    required this.isManual,
    this.editReason,
  });

  factory AttendanceEntry.fromJson(Map<String, dynamic> j) => AttendanceEntry(
        id: j['id'] as String,
        eventType: j['event_type'] as String,
        timestamp: DateTime.parse(j['server_timestamp'] as String).toLocal(),
        distance: (j['distance_to_school'] as num?)?.toDouble(),
        isManual: j['is_manual'] as bool,
        editReason: j['edit_reason'] as String?,
      );
}
