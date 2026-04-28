import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { COLORS } from '@/src/utils/constants';
import type { ChartPoint } from '@/src/hooks/useProgressData';

type ChartType = 'line' | 'bar';

interface ProgressChartCardProps {
  title: string;
  subtitle: string;
  data: ChartPoint[];
  color: string;
  unit?: string;
  chartId: string;
  targetValue?: number;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatValue(value: number, unit?: string): string {
  const formatted = value >= 1000 ? value.toLocaleString() : String(Math.round(value * 10) / 10);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function ProgressChartCard({
  title,
  subtitle,
  data,
  color,
  unit,
  chartId,
  targetValue,
}: ProgressChartCardProps) {
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = windowWidth - 64; // 16px screen padding each side + 16px card padding each side
  const [chartType, setChartType] = useState<ChartType>('line');
  const storageKey = `chartType_${chartId}`;

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((val) => {
      if (val === 'line' || val === 'bar') setChartType(val);
    });
  }, [storageKey]);

  function handleToggle(type: ChartType) {
    setChartType(type);
    void AsyncStorage.setItem(storageKey, type);
  }

  const latestValue = data.length > 0 ? data[data.length - 1].value : null;
  const oldestDate = data.length > 0 ? data[0].date : null;
  const newestDate = data.length > 0 ? data[data.length - 1].date : null;

  const chartData = data.map((p) => ({ value: p.value }));

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {latestValue !== null && (
          <Text style={[styles.latestValue, { color }]}>
            {formatValue(latestValue, unit)}
          </Text>
        )}
      </View>

      {/* Toggle */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, chartType === 'line' && { backgroundColor: color, borderColor: color }]}
          onPress={() => handleToggle('line')}
        >
          <Text style={[styles.toggleLabel, chartType === 'line' && styles.toggleLabelActive]}>
            Line
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, chartType === 'bar' && { backgroundColor: color, borderColor: color }]}
          onPress={() => handleToggle('bar')}
        >
          <Text style={[styles.toggleLabel, chartType === 'bar' && styles.toggleLabelActive]}>
            Bar
          </Text>
        </TouchableOpacity>
      </View>

      {/* Chart */}
      {data.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No data yet</Text>
        </View>
      ) : chartType === 'line' ? (
        <LineChart
          data={chartData}
          color={color}
          thickness={2.5}
          height={80}
          width={chartWidth}
          curved
          hideDataPoints={data.length > 10}
          dataPointsColor={color}
          dataPointsRadius={4}
          hideYAxisText
          hideAxesAndRules
          noOfSections={3}
          initialSpacing={0}
          spacing={Math.max(8, Math.floor(chartWidth / Math.max(data.length, 1)))}
          showReferenceLine1={targetValue !== undefined}
          referenceLine1Position={targetValue}
          referenceLine1Config={{ color, dashWidth: 5, dashGap: 4, thickness: 1 }}
        />
      ) : (
        <BarChart
          data={chartData.map((d) => ({ ...d, frontColor: color }))}
          frontColor={color}
          height={80}
          width={chartWidth}
          hideYAxisText
          hideAxesAndRules
          noOfSections={3}
          barBorderRadius={3}
          barWidth={Math.max(6, Math.floor((chartWidth / Math.max(data.length, 1)) - 4))}
          initialSpacing={2}
          spacing={4}
        />
      )}

      {/* Date range */}
      {oldestDate && newestDate && (
        <View style={styles.dateRow}>
          <Text style={styles.dateLabel}>{formatDate(oldestDate)}</Text>
          <Text style={styles.dateLabel}>{formatDate(newestDate)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 2,
  },
  latestValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  toggleLabelActive: {
    color: '#fff',
  },
  empty: {
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  dateLabel: {
    fontSize: 10,
    color: COLORS.textLight,
  },
});
