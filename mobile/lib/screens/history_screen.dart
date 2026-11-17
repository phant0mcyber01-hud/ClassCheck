import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models.dart';
import '../services/attendance_service.dart';

String _capitalize(String s) => s.isEmpty ? s : '${s[0].toUpperCase()}${s.substring(1)}';

/// Личная история посещаемости за текущий и предыдущие месяцы.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  late DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);
  late Future<List<AttendanceEntry>> _future = AttendanceService.instance.loadMonth(_month);

  void _shift(int delta) {
    final now = DateTime.now();
    final next = DateTime(_month.year, _month.month + delta);
    if (next.isAfter(DateTime(now.year, now.month))) return;
    setState(() {
      _month = next;
      _future = AttendanceService.instance.loadMonth(_month);
    });
  }

  @override
  Widget build(BuildContext context) {
    final title = _capitalize(DateFormat('LLLL yyyy', 'ru').format(_month));
    final now = DateTime.now();
    final isCurrent = _month.year == now.year && _month.month == now.month;

    return Scaffold(
      appBar: AppBar(title: const Text('Моя посещаемость')),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            IconButton(onPressed: () => _shift(-1), icon: const Icon(Icons.chevron_left)),
            SizedBox(
              width: 180,
              child: Text(title, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleMedium),
            ),
            IconButton(onPressed: isCurrent ? null : () => _shift(1), icon: const Icon(Icons.chevron_right)),
          ]),
        ),
        Expanded(
          child: FutureBuilder<List<AttendanceEntry>>(
            future: _future,
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snap.hasError) {
                return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('${snap.error}')));
              }
              final entries = snap.data!;
              if (entries.isEmpty) return const Center(child: Text('За этот месяц отметок нет'));

              // группировка по дням (записи уже отсортированы по убыванию)
              final byDay = <String, List<AttendanceEntry>>{};
              for (final e in entries) {
                byDay.putIfAbsent(DateFormat('yyyy-MM-dd').format(e.timestamp), () => []).add(e);
              }
              final days = byDay.keys.toList();

              return ListView.builder(
                itemCount: days.length,
                itemBuilder: (context, i) => _DayCard(day: days[i], entries: byDay[days[i]]!.reversed.toList()),
              );
            },
          ),
        ),
      ]),
    );
  }
}

class _DayCard extends StatelessWidget {
  final String day;
  final List<AttendanceEntry> entries; // по возрастанию времени
  const _DayCard({required this.day, required this.entries});

  @override
  Widget build(BuildContext context) {
    final date = DateTime.parse(day);
    final hm = DateFormat('HH:mm');

    // отработанное время: пары «приход → уход»
    var worked = Duration.zero;
    DateTime? openIn;
    for (final e in entries) {
      if (e.eventType == 'check_in') {
        openIn = e.timestamp;
      } else if (openIn != null) {
        worked += e.timestamp.difference(openIn);
        openIn = null;
      }
    }

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text(_capitalize(DateFormat('EEEE, d MMMM', 'ru').format(date)),
                  style: Theme.of(context).textTheme.titleSmall),
            ),
            Text('${worked.inHours}:${(worked.inMinutes % 60).toString().padLeft(2, '0')} ч'),
          ]),
          const Divider(),
          for (final e in entries)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                e.eventType == 'check_in' ? Icons.login : Icons.logout,
                color: e.eventType == 'check_in' ? Colors.green.shade700 : Colors.orange.shade800,
              ),
              title: Text('${e.eventType == 'check_in' ? 'Приход' : 'Уход'}  ${hm.format(e.timestamp)}'),
              subtitle: e.isManual ? Text('Исправлено завучем: ${e.editReason ?? ''}') : null,
              trailing: e.isManual ? const Icon(Icons.edit_note, size: 20) : null,
            ),
        ]),
      ),
    );
  }
}
