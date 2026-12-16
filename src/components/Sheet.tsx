import { Feather } from '@expo/vector-icons';
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

interface SheetProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  full?: boolean;
  rightAction?: React.ReactNode;
}

export const Sheet: React.FC<SheetProps> = ({ visible, title, subtitle, onClose, children, full, rightAction }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.panel,
            full ? { maxHeight: '92%', minHeight: '72%' } : { maxHeight: '84%' },
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <Pressable onPress={onClose} style={styles.handleWrap} hitSlop={12}>
            <View style={styles.handle} />
          </Pressable>
          {(title || rightAction) && (
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                {title ? <Text style={styles.title}>{title}</Text> : null}
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              {rightAction}
              <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
                <Feather name="x" size={17} color={C.ink2} />
              </Pressable>
            </View>
          )}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,17,17,0.45)' },
  panel: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  handleWrap: { alignItems: 'center', paddingVertical: 8 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#DCE2DF' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  title: { fontFamily: F.bold, fontSize: 20, color: C.ink, letterSpacing: -0.3 },
  subtitle: { fontFamily: F.regular, fontSize: 13, color: C.ink2, marginTop: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 20 },
});
