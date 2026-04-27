import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/hooks/useAuth';
import { usePrograms } from '@/src/hooks/usePrograms';
import { useClients } from '@/src/hooks/useClients';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Program, ProgramWeek, ProgramDay, Client } from '@/src/models';

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { programs, updateProgram, assignProgram } = usePrograms(user?.id ?? '');
  const { clients } = useClients();

  const program = programs.find((p) => p.id === id);

  if (!program) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ProgramDetail
      id={id ?? ''}
      program={program}
      clients={clients}
      updateProgram={updateProgram}
      assignProgram={assignProgram}
    />
  );
}

function ProgramDetail({
  id,
  program,
  clients,
  updateProgram,
  assignProgram,
}: {
  id: string;
  program: Program;
  clients: Client[];
  updateProgram: (id: string, data: Partial<Omit<Program, 'id' | 'coachId' | 'createdAt'>>) => Promise<void>;
  assignProgram: (programId: string, clientId: string, startDate: Date) => Promise<void>;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showAssign, setShowAssign] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Only show clients who have a userId (app account) — assigning a program
  // to a client without an account is meaningless since the query in
  // useTodayWorkout matches programAssignments where clientId == user.id (Auth UID).
  const activeClients = clients.filter((c) => !!c.userId);

  async function handleAddWeek() {
    if (program.weeks.length >= program.durationWeeks) {
      Alert.alert('Max weeks reached', `This program is ${program.durationWeeks} weeks long.`);
      return;
    }
    const nextWeekNum = program.weeks.length + 1;
    const newWeeks: ProgramWeek[] = [
      ...program.weeks,
      { weekNumber: nextWeekNum, days: [] },
    ];
    await updateProgram(program.id, { weeks: newWeeks });
  }

  async function handleAddDay(weekNumber: number) {
    const week = program.weeks.find((w) => w.weekNumber === weekNumber);
    if (!week) return;
    const existingDayNumbers = week.days.map((d) => d.dayNumber);
    const nextDay = [1,2,3,4,5,6,7].find((n) => !existingDayNumbers.includes(n));
    if (!nextDay) { Alert.alert('Week full', 'All 7 days are already scheduled.'); return; }
    const newWeeks = program.weeks.map((w) =>
      w.weekNumber === weekNumber
        ? { ...w, days: [...w.days, { dayNumber: nextDay, label: `Day ${nextDay}`, exercises: [] }] }
        : w
    );
    await updateProgram(program.id, { weeks: newWeeks });
  }

  const handleAssign = useCallback(async (clientId: string) => {
    setAssigning(true);
    try {
      await assignProgram(program.id, clientId, new Date());
      setShowAssign(false);
      Alert.alert('Assigned!', 'Program starts today for this client.');
    } catch {
      Alert.alert('Error', 'Failed to assign program.');
    } finally {
      setAssigning(false);
    }
  }, [program.id, assignProgram]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerText}>
          <Text style={styles.heading} numberOfLines={1}>{program.name}</Text>
          <Text style={styles.headingSub}>{program.durationWeeks} weeks · {program.weeks.length} built</Text>
        </View>
        <TouchableOpacity
          style={[styles.assignBtn, SHADOWS.sm]}
          onPress={() => setShowAssign(true)}
        >
          <Ionicons name="person-add" size={16} color={COLORS.primary} />
          <Text style={styles.assignBtnText}>Assign</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {program.weeks.map((week: ProgramWeek) => (
          <View key={week.weekNumber} style={styles.weekBlock}>
            <Text style={styles.weekLabel}>Week {week.weekNumber}</Text>
            {week.days
              .slice()
              .sort((a: ProgramDay, b: ProgramDay) => a.dayNumber - b.dayNumber)
              .map((day: ProgramDay) => (
                <TouchableOpacity
                  key={day.dayNumber}
                  style={[styles.dayRow, SHADOWS.sm]}
                  onPress={() => router.push({
                    pathname: `/(tabs)/clients/programs/${id}/day` as any,
                    params: { weekNum: String(week.weekNumber), dayNum: String(day.dayNumber) }
                  })}
                  activeOpacity={0.8}
                >
                  <View style={styles.dayNum}>
                    <Text style={styles.dayNumText}>D{day.dayNumber}</Text>
                  </View>
                  <View style={styles.dayInfo}>
                    <Text style={styles.dayLabel}>{day.label}</Text>
                    <Text style={styles.dayExCount}>{day.exercises.length} exercise{day.exercises.length !== 1 ? 's' : ''}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
                </TouchableOpacity>
              ))
            }
            <TouchableOpacity style={styles.addDayBtn} onPress={() => handleAddDay(week.weekNumber)}>
              <Ionicons name="add-circle-outline" size={16} color={COLORS.primary} />
              <Text style={styles.addDayText}>Add Day</Text>
            </TouchableOpacity>
          </View>
        ))}

        {program.weeks.length < program.durationWeeks && (
          <TouchableOpacity style={[styles.addWeekBtn, SHADOWS.sm]} onPress={handleAddWeek}>
            <Ionicons name="add" size={20} color={COLORS.primary} />
            <Text style={styles.addWeekText}>Add Week {program.weeks.length + 1}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Assign modal */}
      <Modal visible={showAssign} transparent animationType="slide" onRequestClose={() => setShowAssign(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Assign to Client</Text>
            <Text style={styles.modalSub}>Program starts today.</Text>
            {assigning
              ? <ActivityIndicator style={{ marginTop: 24 }} color={COLORS.primary} />
              : (
                <FlatList
                  data={activeClients}
                  keyExtractor={(c) => c.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.clientRow}
                      onPress={() => item.userId && handleAssign(item.userId)}
                    >
                      <Text style={styles.clientName}>{item.name}</Text>
                      <Ionicons name="chevron-forward" size={16} color={COLORS.textLight} />
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={<Text style={styles.modalSub}>No active clients.</Text>}
                />
              )
            }
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowAssign(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 12, backgroundColor: COLORS.surface,
  },
  headerText: { flex: 1, marginRight: 12 },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  headingSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  assignBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.primary + '15', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8,
  },
  assignBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  scroll: { padding: 16, gap: 16, paddingBottom: 60 },
  weekBlock: { gap: 8 },
  weekLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  dayRow: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  dayNum: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.primary + '18', alignItems: 'center', justifyContent: 'center',
  },
  dayNumText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  dayInfo: { flex: 1 },
  dayLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  dayExCount: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  addDayBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, alignSelf: 'flex-start' },
  addDayText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  addWeekBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: COLORS.surface, borderRadius: 12,
    padding: 16, borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed',
  },
  addWeekText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '60%' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 16 },
  clientRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  clientName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  modalClose: { marginTop: 16, alignItems: 'center', paddingVertical: 12 },
  modalCloseText: { fontSize: 15, color: COLORS.textSecondary },
});
