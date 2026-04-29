import { Modal } from 'react-native';
import type { ProgressPhoto } from '@/src/models';

interface Props {
  visible: boolean;
  photos: ProgressPhoto[];
  onClose: () => void;
}

export function BeforeAfterCompare({ visible, onClose }: Props) {
  return <Modal visible={visible} onRequestClose={onClose} />;
}
