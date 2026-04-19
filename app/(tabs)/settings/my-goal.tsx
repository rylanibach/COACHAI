import { useState, useMemo } from 'react';
import {
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Polyline, Circle, Text as SvgText, G } from 'react-native-svg';
import { useAuth } from '@/src/hooks/useAuth';
import { useWeightLog } from '@/src/hooks/useWeightLog';
import { useNutrition } from '@/src/hooks/useNutrition';
import { kgToLbs, lbsToKg, GOAL_LABELS } from '@/src/utils/tdee';
import { COLORS, SHADOWS } from '@/src/utils/constants';

const { width: SCREEN_W } = Dimensions.get('window');
const CHART_W = SCREEN_W - 64;
const CHART_H = 180;
const CHART_PAD_L = 40;
const CHART_PAD_R = 12;
const CHART_PAD_T = 16;
const CHART_PAD_B = 36;

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** Render a custom SVG weight progress line chart */
function WeightChart({
  logs,
  targetWeightKg,
  useKg,
}: {
  logs: { date: Date; weight: number }[];
  targetWeightKg?: number;
  useKg: boolean;
}) {
  // Show last 8 check-ins, oldest → newest
  const recent = [...logs].slice(0, 8).reverse();
  if (recent.length < 1) return null;

  const weights = recent.map((l) => (useKg ? l.weight : kgToLbs(l.weight)));
  const target = targetWeightKg !== undefined
    ? (useKg ? targetWeightKg : kgToLbs(targetWeightKg))
    : undefined;

  const allVals = [...weights, ...(target !== undefined ? [target] : [])];
  const minVal = Math.min(...allVals) - 2;
  const maxVal = Math.max(...allVals) + 2;
  const valRange = maxVal - minVal || 1;

  const plotW = CHART_W - CHART_PAD_L - CHART_PAD_R;
  const plotH = CHART_H - CHART_PAD_T - CHART_PAD_B;

  const xFor = (i: number) =>
    CHART_PAD_L + (recent.length === 1 ? plotW / 2 : (i / (recent.length - 1)) * plotW);
  const yFor = (val: number) =>
    CHART_PAD_T + plotH - ((val - minVal) / valRange) * plotH;

  const points = recent.map((_, i) => `${xFor(i)},${yFor(weights[i])}`).join(' ');
  const targetY = target !== undefined ? yFor(target) : undefined;

  const unit = useKg ? 'kg' : 'lbs';

  return (
    <View style={chartStyles.container}>
      <Svg width={CHART_W} height={CHART_H}>
        {/* Y-axis labels */}
        {[0, 0.5, 1].map((pct) => {
          const val = minVal + pct * valRange;
          const y = CHART_PAD_T + plotH - pct * plotH;
          return (
            <G key={pct}>
              <Line
                x1={CHART_PAD_L}
                y1={y}
                x2={CHART_PAD_L + plotW}
                y2={y}
                stroke={COLORS.border}
                strokeWidth="1"
              />
              <SvgText
                x={CHART_PAD_L - 4}
                y={y + 4}
                fontSize="9"
                fill={COLORS.textLight}
                textAnchor="end"
              >
                {Math.round(val)}
              </SvgText>
            </G>
          );
        })}

        {/* Target weight dashed line */}
        {targetY !== undefined && (
          <Line
            x1={CHART_PAD_L}
            y1={targetY}
            x2={CHART_PAD_L + plotW}
            y2={targetY}
            stroke={COLORS.secondary}
            strokeWidth="1.5"
            strokeDasharray="5,4"
          />
        )}

        {/* Line */}
        {recent.length > 1 && (
          <Polyline
            points={points}
            fill="none"
            stroke={COLORS.primary}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}

        {/* Dots */}
        {recent.map((_, i) => (
          <Circle
            key={i}
            cx={xFor(i)}
            cy={yFor(weights[i])}
            r="4"
            fill={COLORS.primary}
            stroke="#fff"
            strokeWidth="2"
          />
        ))}

        {/* X-axis date labels */}
        {recent.map((log, i) => {
          // Only show every other label if crowded
          if (recent.length > 4 && i % 2 !== 0) return null;
          return (
            <SvgText
              key={i}
              x={xFor(i)}
              y={CHART_H - 6}
              fontSize="9"
              fill={COLORS.textLight}
              textAnchor="middle"
            >
              {formatDate(log.date instanceof Date ? log.date : new Date(log.date))}
            </SvgText>
          );
        })}
      </Svg>

      {/* Legend */}
      <View style={chartStyles.legend}>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: COLORS.primary }]} />
          <Text style={chartStyles.legendLabel}>Weight ({unit})</Text>
        </View>
        {target !== undefined && (
          <View style={chartStyles.legendItem}>
            <View style={[chartStyles.legendDash, { borderColor: COLORS.secondary }]} />
            <Text style={chartStyles.legendLabel}>Target ({Math.round(target * 10) / 10} {unit})</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function MyGoalScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { weightLogs, logWeight } = useWeightLog(user?.id ?? '');
  const { logs: nutritionLogs } = useNutrition(user?.id ?? '', todayStr());

  // Derive today's totals
  const todayCalories = nutritionLogs.reduce((sum, l) => sum + (l.totalCalories ?? 0), 0);
  const todayProtein = nutritionLogs.reduce((sum, l) => sum + (l.totalProtein ?? 0), 0);
  const todayCarbs = nutritionLogs.reduce((sum, l) => sum + (l.totalCarbs ?? 0), 0);
  const todayFat = nutritionLogs.reduce((sum, l) => sum + (l.totalFat ?? 0), 0);

  const calorieGoal = user?.calorieGoal ?? 2000;
  const proteinGoal = user?.proteinGoal ?? 150;
  const carbsGoal = user?.carbsGoal ?? 250;
  const fatGoal = user?.fatGoal ?? 65;
  const goalType = user?.goalType;
  const goalLabel = goalType ? GOAL_LABELS[goalType] : 'No goal set';

  // Unit toggle: default to kg if no preference; detect from stored weight
  const [useKg, setUseKg] = useState(true);
  const [showWeightInput, setShowWeightInput] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Weight chart trend summary
  const trendSummary = useMemo(() => {
    if (weightLogs.length < 2) return null;
    const newest = weightLogs[0];
    const oldest = weightLogs[weightLogs.length - 1];
    const newestDate = newest.date instanceof Date ? newest.date : new Date(newest.date as string);
    const oldestDate = oldest.date instanceof Date ? oldest.date : new Date(oldest.date as string);
    const weeks = Math.max(1, (newestDate.getTime() - oldestDate.getTime()) / (7 * 24 * 3600 * 1000));
    const diffKg = newest.weight - oldest.weight;
    const diffDisplay = useKg
      ? `${Math.abs(diffKg).toFixed(1)} kg`
      : `${Math.abs(kgToLbs(diffKg)).toFixed(1)} lbs`;
    const direction = diffKg < 0 ? 'Lost' : diffKg > 0 ? 'Gained' : 'Maintained';
    const weeksLabel = weeks < 1 ? '< 1 week' : `${Math.round(weeks)} week${Math.round(weeks) !== 1 ? 's' : ''}`;
    return `${direction} ${diffDisplay} in ${weeksLabel}`;
  }, [weightLogs, useKg]);

  async function handleLogWeight() {
    const val = parseFloat(weightInput);
    if (isNaN(val) || val <= 0) {
      Alert.alert('Invalid weight', 'Please enter a valid weight.');
      return;
    }
    const weightKg = useKg ? val : lbsToKg(val);
    setSaving(true);
    try {
      await logWeight({ athleteId: user!.id, weight: weightKg, date: new Date() });
      setWeightInput('');
      setShowWeightInput(false);
    } catch (err) {
      console.error('logWeight error:', err);
      Alert.alert('Error', 'Failed to save weight. Try again.');
    } finally {
      setSaving(false);
    }
  }

  const calorieProgress = Math.min(1, calorieGoal > 0 ? todayCalories / calorieGoal : 0);
  const proteinProgress = Math.min(1, proteinGoal > 0 ? todayProtein / proteinGoal : 0);
  const carbsProgress = Math.min(1, carbsGoal > 0 ? todayCarbs / carbsGoal : 0);
  const fatProgress = Math.min(1, fatGoal > 0 ? todayFat / fatGoal : 0);

  const latestWeightKg = weightLogs.length > 0 ? weightLogs[0].weight : user?.weight;
  const latestDisplay = latestWeightKg !== undefined
    ? (useKg ? `${latestWeightKg.toFixed(1)} kg` : `${kgToLbs(latestWeightKg).toFixed(1)} lbs`)
    : '—';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Goal Summary Card ── */}
        <View style={[styles.summaryCard, SHADOWS.md]}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryLeft}>
              <Text style={styles.summaryGoalLabel}>Your Goal</Text>
              <Text style={styles.summaryGoalType}>{goalLabel}</Text>
            </View>
            <View style={styles.caloriePill}>
              <Text style={styles.calorieNumber}>{calorieGoal.toLocaleString()}</Text>
              <Text style={styles.calorieUnit}>kcal/day</Text>
            </View>
          </View>

          <View style={styles.macroPills}>
            <MacroPill label="Protein" value={proteinGoal} unit="g" color="#3B82F6" />
            <MacroPill label="Carbs" value={carbsGoal} unit="g" color="#F59E0B" />
            <MacroPill label="Fat" value={fatGoal} unit="g" color="#EF4444" />
          </View>

          <TouchableOpacity
            style={styles.editGoalButton}
            onPress={() => router.push('/(tabs)/settings/goal-setup' as never)}
            activeOpacity={0.7}
          >
            <Ionicons name="pencil-outline" size={14} color={COLORS.primary} />
            <Text style={styles.editGoalText}>Edit Goal</Text>
          </TouchableOpacity>
        </View>

        {/* ── Today's Progress ── */}
        <View style={styles.sectionHeader}>
          <Ionicons name="today-outline" size={16} color={COLORS.textSecondary} />
          <Text style={styles.sectionTitle}>Today's Progress</Text>
        </View>

        <View style={[styles.card, SHADOWS.sm]}>
          {/* Calorie progress */}
          <View style={styles.progressRow}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Calories</Text>
              <Text style={styles.progressValue}>{todayCalories} / {calorieGoal} kcal</Text>
            </View>
            <ProgressBar progress={calorieProgress} color={COLORS.primary} />
          </View>

          <View style={styles.divider} />

          {/* Macro bars */}
          <View style={styles.macroGrid}>
            <MacroBar label="Protein" current={todayProtein} goal={proteinGoal} unit="g" color="#3B82F6" progress={proteinProgress} />
            <MacroBar label="Carbs" current={todayCarbs} goal={carbsGoal} unit="g" color="#F59E0B" progress={carbsProgress} />
            <MacroBar label="Fat" current={todayFat} goal={fatGoal} unit="g" color="#EF4444" progress={fatProgress} />
          </View>
        </View>

        {/* ── Weight Check-in ── */}
        <View style={styles.sectionHeader}>
          <Ionicons name="scale-outline" size={16} color={COLORS.textSecondary} />
          <Text style={styles.sectionTitle}>Weight Check-in</Text>
          <View style={styles.spacer} />
          {/* Unit toggle */}
          <View style={styles.unitToggle}>
            <TouchableOpacity
              style={[styles.unitBtn, useKg && styles.unitBtnActive]}
              onPress={() => setUseKg(true)}
            >
              <Text style={[styles.unitBtnText, useKg && styles.unitBtnTextActive]}>kg</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.unitBtn, !useKg && styles.unitBtnActive]}
              onPress={() => setUseKg(false)}
            >
              <Text style={[styles.unitBtnText, !useKg && styles.unitBtnTextActive]}>lbs</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.card, SHADOWS.sm]}>
          <View style={styles.currentWeightRow}>
            <View>
              <Text style={styles.currentWeightLabel}>Latest Weight</Text>
              <Text style={styles.currentWeightValue}>{latestDisplay}</Text>
              {weightLogs.length > 0 && (
                <Text style={styles.currentWeightDate}>
                  {(() => {
                    const d = weightLogs[0].date instanceof Date
                      ? weightLogs[0].date
                      : new Date(weightLogs[0].date as string);
                    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  })()}
                </Text>
              )}
            </View>

            {!showWeightInput && (
              <TouchableOpacity
                style={styles.logWeightBtn}
                onPress={() => setShowWeightInput(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={styles.logWeightBtnText}>Log Weight</Text>
              </TouchableOpacity>
            )}
          </View>

          {showWeightInput && (
            <View style={styles.weightInputRow}>
              <TextInput
                style={styles.weightInput}
                placeholder={useKg ? 'e.g. 75.5' : 'e.g. 166.5'}
                placeholderTextColor={COLORS.textLight}
                keyboardType="decimal-pad"
                value={weightInput}
                onChangeText={setWeightInput}
                autoFocus
              />
              <Text style={styles.weightInputUnit}>{useKg ? 'kg' : 'lbs'}</Text>
              <TouchableOpacity
                style={[styles.saveWeightBtn, saving && { opacity: 0.6 }]}
                onPress={handleLogWeight}
                disabled={saving}
                activeOpacity={0.8}
              >
                <Text style={styles.saveWeightBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { setShowWeightInput(false); setWeightInput(''); }}
                style={styles.cancelWeightBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textLight} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ── Progress Chart ── */}
        {weightLogs.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Ionicons name="trending-down-outline" size={16} color={COLORS.textSecondary} />
              <Text style={styles.sectionTitle}>Weight Progress</Text>
            </View>

            <View style={[styles.card, styles.chartCard, SHADOWS.sm]}>
              <WeightChart
                logs={weightLogs.map((l) => ({
                  date: l.date instanceof Date ? l.date : new Date(l.date as string),
                  weight: l.weight,
                }))}
                targetWeightKg={user?.targetWeight}
                useKg={useKg}
              />

              {trendSummary && (
                <View style={styles.trendSummaryRow}>
                  <Ionicons
                    name={trendSummary.startsWith('Lost') ? 'trending-down' : trendSummary.startsWith('Gained') ? 'trending-up' : 'remove'}
                    size={14}
                    color={trendSummary.startsWith('Lost') ? COLORS.primary : trendSummary.startsWith('Gained') ? COLORS.secondary : COLORS.textSecondary}
                  />
                  <Text style={styles.trendSummaryText}>{trendSummary}</Text>
                </View>
              )}

              {weightLogs.length === 1 && (
                <Text style={styles.chartHint}>Log more check-ins to see your trend line</Text>
              )}
            </View>
          </>
        )}

        {weightLogs.length === 0 && (
          <View style={[styles.card, styles.emptyChart, SHADOWS.sm]}>
            <Ionicons name="analytics-outline" size={36} color={COLORS.border} />
            <Text style={styles.emptyChartTitle}>No check-ins yet</Text>
            <Text style={styles.emptyChartSub}>Log your first weight above to start tracking progress</Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function MacroPill({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  return (
    <View style={[macroPillStyles.pill, { borderColor: color + '30', backgroundColor: color + '10' }]}>
      <Text style={[macroPillStyles.value, { color }]}>{value}{unit}</Text>
      <Text style={macroPillStyles.label}>{label}</Text>
    </View>
  );
}

function ProgressBar({ progress, color }: { progress: number; color: string }) {
  return (
    <View style={progressBarStyles.track}>
      <View style={[progressBarStyles.fill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: color }]} />
    </View>
  );
}

function MacroBar({ label, current, goal, unit, color, progress }: {
  label: string; current: number; goal: number; unit: string; color: string; progress: number;
}) {
  return (
    <View style={macroBarStyles.container}>
      <View style={macroBarStyles.labelRow}>
        <Text style={macroBarStyles.label}>{label}</Text>
        <Text style={[macroBarStyles.value, { color }]}>{current}/{goal}{unit}</Text>
      </View>
      <View style={macroBarStyles.track}>
        <View style={[macroBarStyles.fill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 8 },

  summaryCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 20,
    marginBottom: 8,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  summaryLeft: {},
  summaryGoalLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  summaryGoalType: { fontSize: 20, color: '#fff', fontWeight: '800', marginTop: 2 },
  caloriePill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  calorieNumber: { fontSize: 22, color: '#fff', fontWeight: '900' },
  calorieUnit: { fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: '600' },
  macroPills: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  editGoalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editGoalText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 8,
    marginLeft: 2,
  },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  spacer: { flex: 1 },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 4,
  },
  chartCard: { padding: 12 },

  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 14 },

  progressRow: { gap: 6 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  progressValue: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },

  macroGrid: { flexDirection: 'row', gap: 10 },

  unitToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 2,
  },
  unitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  unitBtnActive: { backgroundColor: COLORS.surface, ...SHADOWS.sm },
  unitBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  unitBtnTextActive: { color: COLORS.primary },

  currentWeightRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  currentWeightLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.4 },
  currentWeightValue: { fontSize: 28, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  currentWeightDate: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },

  logWeightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  logWeightBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  weightInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  weightInput: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  weightInputUnit: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '600', minWidth: 24 },
  saveWeightBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  saveWeightBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  cancelWeightBtn: { padding: 4 },

  trendSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  trendSummaryText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },
  chartHint: { fontSize: 12, color: COLORS.textLight, marginTop: 10, textAlign: 'center', fontStyle: 'italic' },

  emptyChart: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 32,
    marginBottom: 4,
  },
  emptyChartTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textSecondary },
  emptyChartSub: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', maxWidth: 240 },
});

const macroPillStyles = StyleSheet.create({
  pill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  value: { fontSize: 14, fontWeight: '800' },
  label: { fontSize: 10, color: 'rgba(255,255,255,0.7)', fontWeight: '500', marginTop: 1 },
});

const progressBarStyles = StyleSheet.create({
  track: { height: 8, backgroundColor: COLORS.background, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});

const macroBarStyles = StyleSheet.create({
  container: { flex: 1, gap: 4 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  value: { fontSize: 11, fontWeight: '700' },
  track: { height: 6, backgroundColor: COLORS.background, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});

const chartStyles = StyleSheet.create({
  container: { alignItems: 'center' },
  legend: { flexDirection: 'row', gap: 16, marginTop: 4, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendDash: { width: 16, height: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  legendLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
});
