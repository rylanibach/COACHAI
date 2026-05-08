import { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';
import type { ProgressPhoto } from '@/src/models';

interface Props {
  visible: boolean;
  photos: ProgressPhoto[];
  onClose: () => void;
}

type Side = 'before' | 'after';

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function PhotoPicker({
  side,
  selected,
  photos,
  onSelect,
}: {
  side: Side;
  selected: ProgressPhoto | null;
  photos: ProgressPhoto[];
  onSelect: (photo: ProgressPhoto) => void;
}) {
  return (
    <View style={pickerStyles.container}>
      <Text style={pickerStyles.label}>{side === 'before' ? 'Before' : 'After'}</Text>
      {selected ? (
        <Image source={{ uri: selected.downloadUrl }} style={pickerStyles.selected} resizeMode="cover" />
      ) : (
        <View style={pickerStyles.placeholder}>
          <Ionicons name="image-outline" size={28} color={COLORS.textLight} />
          <Text style={pickerStyles.placeholderText}>Tap a photo below</Text>
        </View>
      )}
      <FlatList
        data={photos}
        keyExtractor={(p) => p.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={pickerStyles.strip}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onSelect(item)}
            style={[pickerStyles.thumb, item.id === selected?.id && pickerStyles.thumbSelected]}
          >
            <Image source={{ uri: item.downloadUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

export function BeforeAfterCompare({ visible, photos, onClose }: Props) {
  const { width } = useWindowDimensions();
  const [before, setBefore] = useState<ProgressPhoto | null>(null);
  const [after, setAfter] = useState<ProgressPhoto | null>(null);

  const sideWidth = (width - 32 - 8) / 2;

  function handleClose() {
    setBefore(null);
    setAfter(null);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Compare Photos</Text>
          <TouchableOpacity onPress={handleClose}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Side-by-side display when both selected */}
        {before && after ? (
          <View style={styles.comparison}>
            <View style={[styles.comparePanel, { width: sideWidth }]}>
              <Image source={{ uri: before.downloadUrl }} style={styles.compareImage} resizeMode="cover" />
              <View style={styles.compareLabel}>
                <Text style={styles.compareLabelText}>Before</Text>
                <Text style={styles.compareLabelDate}>{formatDate(before.capturedAt)}</Text>
              </View>
            </View>
            <View style={[styles.comparePanel, { width: sideWidth }]}>
              <Image source={{ uri: after.downloadUrl }} style={styles.compareImage} resizeMode="cover" />
              <View style={styles.compareLabel}>
                <Text style={styles.compareLabelText}>After</Text>
                <Text style={styles.compareLabelDate}>{formatDate(after.capturedAt)}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.pickersRow}>
            <PhotoPicker side="before" selected={before} photos={photos} onSelect={setBefore} />
            <PhotoPicker side="after" selected={after} photos={photos} onSelect={setAfter} />
          </View>
        )}

        {(before || after) && (
          <TouchableOpacity style={styles.resetBtn} onPress={() => { setBefore(null); setAfter(null); }}>
            <Text style={styles.resetBtnText}>Reset selection</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  pickersRow: { flex: 1, flexDirection: 'row', padding: 16, gap: 8 },
  comparison: { flex: 1, flexDirection: 'row', padding: 16, gap: 8, alignItems: 'flex-start' },
  comparePanel: { borderRadius: 12, overflow: 'hidden', position: 'relative' },
  compareImage: { width: '100%', aspectRatio: 3 / 4 },
  compareLabel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)', padding: 8,
  },
  compareLabelText: { color: 'white', fontWeight: '700', fontSize: 13 },
  compareLabelDate: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  resetBtn: { alignSelf: 'center', marginBottom: 16 },
  resetBtnText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
});

const pickerStyles = StyleSheet.create({
  container: { flex: 1 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  selected: { width: '100%', aspectRatio: 3 / 4, borderRadius: 10 },
  placeholder: {
    width: '100%', aspectRatio: 3 / 4, borderRadius: 10,
    backgroundColor: COLORS.borderLight, borderWidth: 1.5,
    borderColor: COLORS.border, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  placeholderText: { fontSize: 11, color: COLORS.textLight, marginTop: 4 },
  strip: { marginTop: 8 },
  thumb: {
    width: 52, height: 52, borderRadius: 6,
    marginRight: 6, overflow: 'hidden',
    backgroundColor: COLORS.borderLight,
  },
  thumbSelected: { borderWidth: 2, borderColor: COLORS.primary },
});
