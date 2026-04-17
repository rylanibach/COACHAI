import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/hooks/useAuth';
import { useAppointments } from '@/src/hooks/useAppointments';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Appointment, AppointmentStatus } from '@/src/models';

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatDateTimeLocal(d: Date): string {
  // returns YYYY-MM-DDTHH:MM for TextInput
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDateTimeLocal(s: string): Date | null {
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function statusColor(status: AppointmentStatus) {
  switch (status) {
    case 'scheduled': return COLORS.primary;
    case 'completed': return COLORS.success;
    case 'cancelled': return COLORS.error;
  }
}

function statusBg(status: AppointmentStatus) {
  switch (status) {
    case 'scheduled': return COLORS.primaryLight + '25';
    case 'completed': return COLORS.successLight;
    case 'cancelled': return COLORS.errorLight;
  }
}

// ─── Appointment Card ────────────────────────────────────────────────────────

function AppointmentCard({
  appt,
  onStatusChange,
  onDelete,
}: {
  appt: Appointment;
  onStatusChange: (id: string, status: AppointmentStatus) => void;
  onDelete: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  function handleAction() {
    if (appt.status !== 'scheduled') return;
    Alert.alert(appt.title, 'What would you like to do?', [
      {
        text: 'Mark Completed',
        onPress: () => onStatusChange(appt.id, 'completed'),
      },
      {
        text: 'Cancel Appointment',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Cancel?', 'This cannot be undone.', [
            { text: 'No', style: 'cancel' },
            { text: 'Yes, Cancel', style: 'destructive', onPress: () => onStatusChange(appt.id, 'cancelled') },
          ]),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Delete?', 'This will permanently remove the appointment.', [
            { text: 'No', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => onDelete(appt.id) },
          ]),
      },
      { text: 'Close', style: 'cancel' },
    ]);
  }

  const statusCol = statusColor(appt.status);
  const statusBg_ = statusBg(appt.status);

  return (
    <TouchableOpacity
      style={[styles.card, SHADOWS.sm]}
      onPress={() => setExpanded((v) => !v)}
      onLongPress={appt.status === 'scheduled' ? handleAction : undefined}
      activeOpacity={0.85}
    >
      {/* Color bar */}
      <View style={[styles.cardAccent, { backgroundColor: statusCol }]} />

      <View style={styles.cardBody}>
        {/* Top row */}
        <View style={styles.cardTop}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>{appt.title}</Text>
            <Text style={styles.cardClient} numberOfLines={1}>{appt.clientName}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusBg_ }]}>
            <Text style={[styles.statusText, { color: statusCol }]}>
              {appt.status.charAt(0).toUpperCase() + appt.status.slice(1)}
            </Text>
          </View>
        </View>

        {/* Meta row */}
        <View style={styles.cardMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={13} color={COLORS.textSecondary} />
            <Text style={styles.metaText}>{formatDate(appt.date)}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={13} color={COLORS.textSecondary} />
            <Text style={styles.metaText}>{formatTime(appt.date)}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="hourglass-outline" size={13} color={COLORS.textSecondary} />
            <Text style={styles.metaText}>{appt.durationMinutes} min</Text>
          </View>
        </View>

        {/* Expanded detail */}
        {expanded && (
          <View style={styles.cardDetail}>
            {appt.location ? (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={14} color={COLORS.textSecondary} />
                <Text style={styles.detailText}>{appt.location}</Text>
              </View>
            ) : null}
            {appt.notes ? (
              <View style={styles.detailRow}>
                <Ionicons name="document-text-outline" size={14} color={COLORS.textSecondary} />
                <Text style={styles.detailText}>{appt.notes}</Text>
              </View>
            ) : null}
            {appt.status === 'scheduled' && (
              <TouchableOpacity style={styles.actionBtn} onPress={handleAction}>
                <Text style={styles.actionBtnText}>Manage Appointment</Text>
                <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ─── Add Appointment Modal ───────────────────────────────────────────────────

type FormState = {
  title: string;
  clientName: string;
  dateTime: string;
  durationMinutes: string;
  location: string;
  notes: string;
};

function defaultForm(): FormState {
  const soon = new Date();
  soon.setHours(soon.getHours() + 1, 0, 0, 0);
  return {
    title: '',
    clientName: '',
    dateTime: formatDateTimeLocal(soon),
    durationMinutes: '60',
    location: '',
    notes: '',
  };
}

function AddModal({
  visible,
  coachId,
  coachName,
  onClose,
  onCreate,
}: {
  visible: boolean;
  coachId: string;
  coachName: string;
  onClose: () => void;
  onCreate: (params: Omit<Appointment, 'id' | 'createdAt'>) => Promise<void>;
}) {
  const [form, setForm] = useState<FormState>(defaultForm);
  const [saving, setSaving] = useState(false);

  function set(key: keyof FormState, val: string) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleCreate() {
    if (!form.title.trim()) {
      Alert.alert('Required', 'Please enter a title.');
      return;
    }
    if (!form.clientName.trim()) {
      Alert.alert('Required', 'Please enter a client name.');
      return;
    }
    const date = parseDateTimeLocal(form.dateTime);
    if (!date) {
      Alert.alert('Invalid date', 'Please enter a valid date and time.');
      return;
    }
    const dur = parseInt(form.durationMinutes, 10);
    if (isNaN(dur) || dur <= 0) {
      Alert.alert('Invalid duration', 'Please enter a duration in minutes.');
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        coachId,
        coachName,
        athleteId: null,
        clientId: null,
        clientName: form.clientName.trim(),
        title: form.title.trim(),
        date,
        durationMinutes: dur,
        location: form.location.trim(),
        notes: form.notes.trim(),
        status: 'scheduled',
      });
      setForm(defaultForm());
      onClose();
    } catch (err) {
      console.error('Create appointment error:', err);
      Alert.alert('Error', 'Failed to create appointment. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.modalCancel}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>New Appointment</Text>
          <TouchableOpacity onPress={handleCreate} disabled={saving} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            {saving
              ? <ActivityIndicator size="small" color={COLORS.primary} />
              : <Text style={styles.modalSave}>Save</Text>
            }
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
          <Field label="Title *">
            <TextInput
              style={styles.input}
              value={form.title}
              onChangeText={(v) => set('title', v)}
              placeholder="e.g. Weekly Training Session"
              placeholderTextColor={COLORS.textLight}
            />
          </Field>

          <Field label="Client Name *">
            <TextInput
              style={styles.input}
              value={form.clientName}
              onChangeText={(v) => set('clientName', v)}
              placeholder="Client's full name"
              placeholderTextColor={COLORS.textLight}
              autoCapitalize="words"
            />
          </Field>

          <Field label="Date & Time *" hint="Format: YYYY-MM-DDTHH:MM">
            <TextInput
              style={styles.input}
              value={form.dateTime}
              onChangeText={(v) => set('dateTime', v)}
              placeholder="2026-04-20T10:00"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
            />
          </Field>

          <Field label="Duration (minutes)">
            <TextInput
              style={styles.input}
              value={form.durationMinutes}
              onChangeText={(v) => set('durationMinutes', v)}
              placeholder="60"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
            />
          </Field>

          <Field label="Location">
            <TextInput
              style={styles.input}
              value={form.location}
              onChangeText={(v) => set('location', v)}
              placeholder="e.g. Zoom, Gym, Park"
              placeholderTextColor={COLORS.textLight}
            />
          </Field>

          <Field label="Notes">
            <TextInput
              style={[styles.input, styles.textArea]}
              value={form.notes}
              onChangeText={(v) => set('notes', v)}
              placeholder="Any notes or agenda for this appointment…"
              placeholderTextColor={COLORS.textLight}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </Field>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {hint && <Text style={styles.fieldHint}>{hint}</Text>}
      {children}
    </View>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

type Tab = 'upcoming' | 'past' | 'all';

export default function CalendarScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { appointments, upcoming, past, loading, createAppointment, updateAppointmentStatus, deleteAppointment } =
    useAppointments(user?.id ?? '', 'coach');

  const [tab, setTab] = useState<Tab>('upcoming');
  const [showAdd, setShowAdd] = useState(false);
  const [refreshing] = useState(false);

  const displayed = tab === 'upcoming' ? upcoming : tab === 'past' ? past : appointments;

  // Grouped by date label
  const grouped = useCallback(() => {
    const map: Record<string, Appointment[]> = {};
    for (const appt of displayed) {
      const key = formatDate(appt.date);
      if (!map[key]) map[key] = [];
      map[key].push(appt);
    }
    return Object.entries(map);
  }, [displayed])();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Calendar</Text>
          <Text style={styles.headerSub}>
            {upcoming.length} upcoming · {past.length} past
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAdd(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['upcoming', 'past', 'all'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabItem, tab === t && styles.tabItemActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabLabel, tab === t && styles.tabLabelActive]}>
              {t === 'upcoming' ? 'Upcoming' : t === 'past' ? 'Past' : 'All'}
            </Text>
            {tab === t && <View style={styles.tabUnderline} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : grouped.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.center}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={COLORS.primary} />}
        >
          <Ionicons name="calendar-outline" size={56} color={COLORS.border} />
          <Text style={styles.emptyTitle}>
            {tab === 'upcoming' ? 'No upcoming appointments' : tab === 'past' ? 'No past appointments' : 'No appointments yet'}
          </Text>
          <Text style={styles.emptyBody}>
            {tab === 'upcoming'
              ? 'Tap + to schedule your next session with a client.'
              : 'Completed and cancelled appointments will appear here.'}
          </Text>
          {tab === 'upcoming' && (
            <TouchableOpacity style={styles.emptyBtn} onPress={() => setShowAdd(true)}>
              <Ionicons name="add-circle" size={18} color="#fff" />
              <Text style={styles.emptyBtnText}>Schedule Appointment</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={COLORS.primary} />}
        >
          {grouped.map(([dateLabel, appts]) => (
            <View key={dateLabel}>
              <View style={styles.dateHeader}>
                <View style={styles.dateDot} />
                <Text style={styles.dateLabel}>{dateLabel}</Text>
              </View>
              {appts.map((appt) => (
                <AppointmentCard
                  key={appt.id}
                  appt={appt}
                  onStatusChange={updateAppointmentStatus}
                  onDelete={deleteAppointment}
                />
              ))}
            </View>
          ))}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      {/* Add Modal */}
      <AddModal
        visible={showAdd}
        coachId={user?.id ?? ''}
        coachName={user?.displayName ?? 'Coach'}
        onClose={() => setShowAdd(false)}
        onCreate={createAppointment}
      />
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.sm,
  },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' },
  tabItemActive: {},
  tabLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  tabLabelActive: { color: COLORS.primary },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, textAlign: 'center', marginTop: 8 },
  emptyBody: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
    ...SHADOWS.sm,
  },
  emptyBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  list: { padding: 16, gap: 0 },

  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 8,
    paddingLeft: 4,
  },
  dateDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  dateLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    marginBottom: 10,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  cardAccent: { width: 4 },
  cardBody: { flex: 1, padding: 14, gap: 6 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  cardClient: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  statusText: { fontSize: 11, fontWeight: '700' },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: COLORS.textSecondary },

  cardDetail: { marginTop: 8, gap: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  detailText: { fontSize: 13, color: COLORS.textSecondary, flex: 1, lineHeight: 18 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  actionBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, flex: 1 },

  // Modal
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  modalCancel: { fontSize: 16, color: COLORS.textSecondary },
  modalSave: { fontSize: 16, color: COLORS.primary, fontWeight: '700' },
  modalContent: { padding: 20, gap: 4 },

  field: { marginBottom: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 6 },
  fieldHint: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 4 },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
});
