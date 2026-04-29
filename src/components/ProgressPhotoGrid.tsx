import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/utils/constants';
import { useProgressPhotos } from '@/src/hooks/useProgressPhotos';
import { BeforeAfterCompare } from './BeforeAfterCompare';
import type { ProgressPhoto } from '@/src/models';

interface Props {
  athleteId: string;
  readOnly?: boolean;
}

export function ProgressPhotoGrid({ athleteId, readOnly = false }: Props) {
  const { width } = useWindowDimensions();
  const { photos, loading, uploading, uploadPhoto, togglePrivacy, deletePhoto } =
    useProgressPhotos(athleteId);

  const [fullScreenPhoto, setFullScreenPhoto] = useState<ProgressPhoto | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  // Cell size: screen width minus horizontal padding (32) minus 2 gaps between 3 columns (8)
  const cellSize = (width - 32 - 8) / 3;

  const handleAddPhoto = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission required',
        'Please allow access to your photo library in Settings.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      try {
        await uploadPhoto(result.assets[0].uri);
      } catch {
        Alert.alert('Upload failed', 'Could not upload photo. Please try again.');
      }
    }
  }, [uploadPhoto]);

  const handleLongPress = useCallback(
    (photo: ProgressPhoto) => {
      if (readOnly) return;
      Alert.alert(
        'Photo options',
        undefined,
        [
          {
            text: photo.isSharedWithCoach ? 'Make private' : 'Share with coach',
            onPress: () => togglePrivacy(photo.id, photo.isSharedWithCoach),
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () =>
              Alert.alert('Delete photo?', 'This cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => deletePhoto(photo.id, photo.storageRef),
                },
              ]),
          },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
    },
    [readOnly, togglePrivacy, deletePhoto],
  );

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const data: Array<ProgressPhoto | { id: '__add__' }> = readOnly
    ? photos
    : [{ id: '__add__' }, ...photos];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Progress Photos</Text>
        {!readOnly && photos.length >= 2 && (
          <TouchableOpacity onPress={() => setCompareOpen(true)} style={styles.compareBtn}>
            <Text style={styles.compareBtnText}>Compare</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Grid */}
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        numColumns={3}
        scrollEnabled={false}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => {
          if (item.id === '__add__') {
            return (
              <TouchableOpacity
                style={[styles.cell, { width: cellSize, height: cellSize }, styles.addCell]}
                onPress={handleAddPhoto}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : (
                  <Ionicons name="camera-outline" size={28} color={COLORS.textLight} />
                )}
              </TouchableOpacity>
            );
          }
          const photo = item as ProgressPhoto;
          return (
            <TouchableOpacity
              style={[styles.cell, { width: cellSize, height: cellSize }]}
              onPress={() => setFullScreenPhoto(photo)}
              onLongPress={() => handleLongPress(photo)}
              activeOpacity={0.85}
            >
              <Image
                source={{ uri: photo.downloadUrl }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              {!readOnly && !photo.isSharedWithCoach && (
                <View style={styles.lockBadge}>
                  <Ionicons name="lock-closed" size={10} color="white" />
                </View>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          readOnly ? (
            <Text style={styles.emptyText}>No shared photos yet.</Text>
          ) : null
        }
      />

      {/* Full-screen viewer */}
      <Modal
        visible={fullScreenPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenPhoto(null)}
      >
        <TouchableOpacity
          style={styles.fullScreenBackdrop}
          activeOpacity={1}
          onPress={() => setFullScreenPhoto(null)}
        >
          {fullScreenPhoto && (
            <Image
              source={{ uri: fullScreenPhoto.downloadUrl }}
              style={styles.fullScreenImage}
              resizeMode="contain"
            />
          )}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => setFullScreenPhoto(null)}
          >
            <Ionicons name="close-circle" size={32} color="white" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Before/After comparison */}
      <BeforeAfterCompare
        visible={compareOpen}
        photos={photos}
        onClose={() => setCompareOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 16 },
  loadingWrap: { height: 100, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  compareBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight + '30',
  },
  compareBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  row: { gap: 4, marginBottom: 4 },
  cell: {
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: COLORS.borderLight,
    position: 'relative',
  },
  addCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  lockBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    padding: 3,
  },
  emptyText: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', paddingVertical: 16 },
  fullScreenBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScreenImage: { width: '100%', height: '80%' },
  closeBtn: { position: 'absolute', top: 52, right: 16 },
});
