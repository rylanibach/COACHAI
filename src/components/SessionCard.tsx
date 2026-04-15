import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';
import { formatDate, formatTime, formatDuration, truncateText } from '@/src/utils/formatters';
import type { Session } from '@/src/models';

interface SessionCardProps {
  session: Session;
}

export function SessionCard({ session }: SessionCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.date}>{formatDate(session.date)}</Text>
          <Text style={styles.time}>{formatTime(session.date)}</Text>
        </View>
        <View style={styles.badges}>
          {session.aiNotes && (
            <View style={styles.aiBadge}>
              <Ionicons name="sparkles" size={12} color="#FFFFFF" />
              <Text style={styles.aiBadgeText}>AI</Text>
            </View>
          )}
          {session.actionItems.length > 0 && (
            <View style={styles.actionBadge}>
              <Text style={styles.actionBadgeText}>
                {session.actionItems.length} action{session.actionItems.length !== 1 ? 's' : ''}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
          <Text style={styles.metaText}>{formatDuration(session.duration)}</Text>
        </View>
        {session.location ? (
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={COLORS.textSecondary} />
            <Text style={styles.metaText}>{session.location}</Text>
          </View>
        ) : null}
        {session.mood ? (
          <View style={styles.metaItem}>
            <Text style={styles.moodEmoji}>
              {session.mood === 'positive' ? '😊' : session.mood === 'challenging' ? '😤' : '😐'}
            </Text>
            <Text style={styles.metaText}>{session.mood}</Text>
          </View>
        ) : null}
      </View>

      {session.rawNotes ? (
        <Text style={styles.notes}>{truncateText(session.rawNotes, 120)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  date: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  time: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    gap: 3,
  },
  aiBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  actionBadge: {
    backgroundColor: COLORS.surface,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionBadgeText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  moodEmoji: {
    fontSize: 13,
  },
  notes: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});
