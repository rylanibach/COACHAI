import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import { useAuth } from '@/src/hooks/useAuth';
import { makeConversationId } from '@/src/hooks/useMessages';
import { useNutrition } from '@/src/hooks/useNutrition';
import { useTodayWorkout } from '@/src/hooks/useTodayWorkout';
import { useAthleteCheckIn } from '@/src/hooks/useAthleteCheckIn';
import { useProgressData } from '@/src/hooks/useProgressData';
import { ProgressChartCard } from '@/src/components/ProgressChartCard';
import { ProgressPhotoGrid } from '@/src/components/ProgressPhotoGrid';
import { COLORS, SHADOWS } from '@/src/utils/constants';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const TODAY = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function AthleteHomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [programCardSkipped, setProgramCardSkipped] = useState(false);

  const firstName = user?.displayName?.split(' ')[0] || 'Athlete';
  const hasCoach = Boolean(user?.coachId);
  const calorieGoal = user?.calorieGoal ?? 2000;

  const { logs: nutritionLogs } = useNutrition(user?.id ?? '', todayStr());
  const todayCalories = nutritionLogs.reduce((sum, l) => sum + (l.totalCalories ?? 0), 0);
  const todayWater = nutritionLogs.reduce((sum, l) => sum + (l.waterGlasses ?? 0), 0);

  const { todayDay, isRestDay, weekNumber, assignment, program, loading: programLoading } = useTodayWorkout(user?.id ?? '');
  const showProgramCard = !programLoading && !programCardSkipped && (!!todayDay || isRestDay);

  const { thisWeekCheckIn, loading: checkInLoading } = useAthleteCheckIn(user?.id ?? '');
  const showCheckInCard = hasCoach && !checkInLoading;
  const { bodyweight, calories, volume, steps } = useProgressData(user?.id ?? '');

  function handleLogWorkout() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push('/(tabs)/workout/log' as any);
  }

  function handleLogMeal() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push('/(tabs)/nutrition/log' as any);
  }

  function handleMessageCoach() {
    if (!user?.coachId || !user?.id) {
      Alert.alert('No Coach', 'Connect with a coach first to send messages.');
      return;
    }
    const conversationId = makeConversationId(user.coachId, user.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push(`/(tabs)/messages/${conversationId}` as any);
  }

  function handleFindCoach() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push('/(tabs)/discover' as any);
  }

  return (
    <View style={styles.container}>
      {/* Bold green header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.greeting}>Hey, {firstName}! 👋</Text>
        <Text style={styles.dateText}>{TODAY}</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* CTA banner if no goal set */}
        {!user?.calorieGoal && (
          <TouchableOpacity
            style={styles.ctaBanner}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            onPress={() => router.push('/(tabs)/settings/goal-setup' as any)}
            activeOpacity={0.85}
          >
            <View style={styles.ctaBannerLeft}>
              <Ionicons name="trophy-outline" size={22} color="#fff" />
              <View>
                <Text style={styles.ctaBannerTitle}>Set Up Your Calorie Goal</Text>
                <Text style={styles.ctaBannerSub}>Personalized targets based on your stats</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        )}

        {/* Weekly Check-in Card */}
        {showCheckInCard && (
          <TouchableOpacity
            style={[
              styles.checkInCard,
              thisWeekCheckIn ? styles.checkInCardSubmitted : styles.checkInCardDue,
            ]}
            onPress={() => router.push('/(tabs)/workout/check-in' as any)}
            activeOpacity={0.85}
          >
            <View style={styles.checkInCardRow}>
              <Text style={styles.checkInCardTitle}>
                {thisWeekCheckIn ? '✓ Check-in Submitted' : '📋 Weekly Check-in Due'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
            </View>
            <Text style={styles.checkInCardSub}>
              {thisWeekCheckIn
                ? `Week of ${thisWeekCheckIn.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${thisWeekCheckIn.coachReply ? ' · Coach replied' : ''}`
                : 'Help your coach track your progress'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Today's Workout Program Card */}
        {showProgramCard && (
          <View style={styles.programCard}>
            {isRestDay ? (
              <View style={styles.programCardInner}>
                <Text style={styles.programCardTitle}>🛌 Rest Day</Text>
                <Text style={styles.programCardSub}>
                  Week {weekNumber} of {program?.durationWeeks} · Recovery day
                </Text>
              </View>
            ) : todayDay ? (
              <View style={styles.programCardInner}>
                <Text style={styles.programCardTitle}>💪 Today · Week {weekNumber} · {todayDay.label}</Text>
                <Text style={styles.programCardSub} numberOfLines={1}>
                  {todayDay.exercises.slice(0, 3).map((e) => e.name).join(' · ')}
                  {todayDay.exercises.length > 3 ? ` +${todayDay.exercises.length - 3} more` : ''}
                </Text>
                <TouchableOpacity
                  style={styles.startWorkoutBtn}
                  onPress={() => {
                    if (!assignment || !program) return;
                    router.push({
                      pathname: '/(tabs)/workout/log' as any,
                      params: {
                        prefill: 'true',
                        programId: assignment.programId,
                        assignmentId: assignment.id,
                        weekNum: String(weekNumber),
                        dayNum: String(todayDay.dayNumber),
                      },
                    });
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="play-circle" size={18} color="#fff" />
                  <Text style={styles.startWorkoutText}>Start Workout</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setProgramCardSkipped(true)}
                  style={{ alignSelf: 'flex-start', marginTop: 8 }}
                >
                  <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>Skip today</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}

        {/* Today's Summary */}
        <Text style={styles.sectionTitle}>Today's Summary</Text>
        <View style={[styles.summaryCard, SHADOWS.md]}>
          <SummaryRow
            icon="flame"
            iconColor={COLORS.secondary}
            label="Calories"
            value={`${todayCalories} / ${calorieGoal.toLocaleString()} kcal`}
          />
          <View style={styles.divider} />
          <SummaryRow
            icon="barbell"
            iconColor={COLORS.primary}
            label="Workout"
            value="Not started"
            valueColor={COLORS.textLight}
          />
          <View style={styles.divider} />
          <SummaryRow
            icon="water"
            iconColor="#0EA5E9"
            label="Water"
            value={`${todayWater} / 8 glasses`}
            valueColor={todayWater === 0 ? COLORS.textLight : undefined}
          />
        </View>

        {/* Quick Log Buttons */}
        <Text style={styles.sectionTitle}>Quick Log</Text>
        <View style={styles.quickLogRow}>
          <QuickLogButton
            icon="barbell"
            label="Log Workout"
            color={COLORS.primary}
            bgColor={COLORS.primary + '18'}
            onPress={handleLogWorkout}
          />
          <QuickLogButton
            icon="restaurant"
            label="Log Meal"
            color={COLORS.secondary}
            bgColor={COLORS.secondary + '18'}
            onPress={handleLogMeal}
          />
          <QuickLogButton
            icon="chatbubble-ellipses"
            label="Message Coach"
            color="#7C3AED"
            bgColor="#7C3AED18"
            onPress={handleMessageCoach}
          />
        </View>

        {/* Your Coach */}
        <Text style={styles.sectionTitle}>Your Coach</Text>
        {hasCoach ? (
          <View style={[styles.coachCard, SHADOWS.sm]}>
            <View style={styles.coachAvatar}>
              <Ionicons name="person" size={28} color={COLORS.textOnPrimary} />
            </View>
            <View style={styles.coachInfo}>
              <Text style={styles.coachName}>Your Coach</Text>
              <Text style={styles.coachSub}>Personal trainer</Text>
            </View>
            <View style={styles.connectedBadge}>
              <Text style={styles.connectedText}>Connected</Text>
            </View>
          </View>
        ) : (
          <View style={[styles.findCoachCard, SHADOWS.sm]}>
            <Ionicons name="search" size={24} color={COLORS.primary} />
            <View style={styles.findCoachText}>
              <Text style={styles.findCoachTitle}>No coach yet</Text>
              <Text style={styles.findCoachSub}>Connect with a certified FitCoach trainer</Text>
            </View>
            <TouchableOpacity
              style={styles.findCoachButton}
              onPress={handleFindCoach}
              activeOpacity={0.8}
            >
              <Text style={styles.findCoachButtonText}>Find</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Streak card */}
        <View style={[styles.streakCard, SHADOWS.md]}>
          <Text style={styles.streakEmoji}>🔥</Text>
          <View style={styles.streakTextWrap}>
            <Text style={styles.streakTitle}>Day 1 of your journey</Text>
            <Text style={styles.streakSub}>Every great athlete started somewhere. Keep going!</Text>
          </View>
        </View>

        {/* Progress charts */}
        <View style={styles.progressSection}>
          <Text style={styles.sectionHeading}>My Progress</Text>
          <Text style={styles.sectionHeadingSub}>Last 90 days</Text>
          <ProgressChartCard
            title="Bodyweight"
            subtitle="from weekly check-ins"
            data={bodyweight}
            color="#059669"
            unit="kg"
            chartId="bodyweight"
          />
          <ProgressChartCard
            title="Daily Calories"
            subtitle="from nutrition logs"
            data={calories}
            color="#F97316"
            unit="kcal"
            chartId="calories"
            targetValue={user?.calorieGoal}
          />
          <ProgressChartCard
            title="Workout Volume"
            subtitle="weekly sets × reps × weight"
            data={volume}
            color="#7C3AED"
            chartId="volume"
          />
          <ProgressChartCard
            title="Daily Steps"
            subtitle="from Apple Health / Health Connect"
            data={steps}
            color="#0EA5E9"
            chartId="steps"
          />
          {user?.id && <ProgressPhotoGrid athleteId={user.id} />}
        </View>
      </ScrollView>
    </View>
  );
}

/* ─── Sub-components ─────────────────────────────────────────────────── */

function SummaryRow({
  icon,
  iconColor,
  label,
  value,
  valueColor,
}: {
  icon: IoniconsName;
  iconColor: string;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.summaryRow}>
      <View style={[styles.summaryIconCircle, { backgroundColor: iconColor + '18' }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, valueColor ? { color: valueColor } : undefined]}>
        {value}
      </Text>
    </View>
  );
}

function QuickLogButton({
  icon,
  label,
  color,
  bgColor,
  onPress,
}: {
  icon: IoniconsName;
  label: string;
  color: string;
  bgColor: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.quickLogCard, SHADOWS.sm]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.quickLogIcon, { backgroundColor: bgColor }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.quickLogLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ─── Styles ─────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
  },
  dateText: {
    fontSize: 14,
    color: COLORS.textOnPrimary,
    opacity: 0.8,
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
    marginTop: 4,
  },

  ctaBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  ctaBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  ctaBannerTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  ctaBannerSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },

  /* Summary card */
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  summaryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },

  /* Quick log */
  quickLogRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  quickLogCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
  },
  quickLogIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickLogLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },

  /* Coach card (connected) */
  coachCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 28,
  },
  coachAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coachInfo: {
    flex: 1,
  },
  coachName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  coachSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  connectedBadge: {
    backgroundColor: COLORS.successLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  connectedText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.success,
  },

  /* Find coach card */
  findCoachCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 28,
  },
  findCoachText: {
    flex: 1,
  },
  findCoachTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  findCoachSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  findCoachButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  findCoachButtonText: {
    color: COLORS.textOnPrimary,
    fontSize: 13,
    fontWeight: '700',
  },

  /* Program card */
  programCard: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  programCardInner: { padding: 16, gap: 6 },
  programCardTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  programCardSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  startWorkoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20,
    paddingHorizontal: 16, paddingVertical: 8, alignSelf: 'flex-start', marginTop: 4,
  },
  startWorkoutText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  checkInCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    gap: 4,
  },
  checkInCardDue: {
    backgroundColor: '#7C3AED',
  },
  checkInCardSubmitted: {
    backgroundColor: COLORS.primary,
  },
  checkInCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkInCardTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  checkInCardSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)' },

  /* Streak card */
  streakCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 4,
  },
  streakEmoji: {
    fontSize: 36,
  },
  streakTextWrap: {
    flex: 1,
  },
  streakTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  streakSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 4,
    lineHeight: 18,
  },
  progressSection: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    marginTop: 20,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 2,
  },
  sectionHeadingSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 14,
  },
});
