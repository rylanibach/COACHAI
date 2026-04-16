import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '@/src/utils/constants';
import type { Client } from '@/src/models';

const STATUS_COLORS: Record<Client['status'], string> = {
  active: COLORS.success,
  paused: COLORS.warning,
  completed: COLORS.secondary,
  archived: COLORS.textSecondary,
};

const STATUS_LABELS: Record<Client['status'], string> = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

const AVATAR_COLORS = [
  '#2563EB', '#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#EC4899',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface ClientCardProps {
  client: Client;
  onPress: (id: string) => void;
}

export function ClientCard({ client, onPress }: ClientCardProps) {
  const initial = client.name.charAt(0).toUpperCase();
  const statusColor = STATUS_COLORS[client.status] || COLORS.textSecondary;
  const statusLabel = STATUS_LABELS[client.status] || client.status;
  const avatarBg = getAvatarColor(client.name);

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(client.id)}
      activeOpacity={0.7}
    >
      <View style={styles.row}>
        {/* Left: Avatar */}
        <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>

        {/* Middle: Info */}
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{client.name}</Text>
          {client.coachingType ? (
            <Text style={styles.coachingType} numberOfLines={1}>{client.coachingType}</Text>
          ) : null}
          {client.goals ? (
            <Text style={styles.goals} numberOfLines={1}>{client.goals}</Text>
          ) : null}
        </View>

        {/* Right: Status + Chevron */}
        <View style={styles.rightSection}>
          <View style={styles.statusBadge}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    ...SHADOWS.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    marginRight: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  coachingType: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  goals: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 2,
  },
  rightSection: {
    alignItems: 'flex-end',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
