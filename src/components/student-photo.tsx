import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import type { CameraView as CameraViewType } from 'expo-camera';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getOsobaApiErrorMessage } from '@/services/providers/apiOsobaProvider';
import { osobaFacade } from '@/services/osobaFacade';

interface StudentPhotoProps {
  studentId: number;
  image?: string | null;
  onImageChange: (image: string | null) => void;
}

export function getStudentPhotoUri(image?: string | null): string | null {
  if (!image) return null;
  return image.startsWith('data:image/')
    ? image
    : `data:image/png;base64,${image}`;
}

export function StudentPhoto({ studentId, image, onImageChange }: StudentPhotoProps) {
  const theme = useTheme();
  const cameraRef = useRef<CameraViewType>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraVisible, setCameraVisible] = useState(false);
  const [photoVisible, setPhotoVisible] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const imageUri = getStudentPhotoUri(image);

  const openCamera = async () => {
    setMessage('');
    if (!permission?.granted) {
      try {
        const result = await requestPermission();
        if (!result.granted) {
          setMessage(
            result.canAskAgain
              ? 'Za snimanje fotografije potrebno je dopustiti pristup kameri.'
              : 'Pristup kameri je isključen. Omogućite ga u postavkama uređaja.'
          );
          return;
        }
      } catch (error) {
        setMessage(`Nije moguće zatražiti pristup kameri. ${getOsobaApiErrorMessage(error)}`);
        return;
      }
    }

    setCameraReady(false);
    setCameraVisible(true);
  };

  const takeAndSavePhoto = async () => {
    if (!cameraRef.current || !cameraReady || isSaving) return;

    setIsSaving(true);
    setMessage('');
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.75 });
      if (!photo.uri) throw new Error('Kamera nije vratila fotografiju.');

      const context = ImageManipulator.manipulate(photo.uri, {
        maxWidth: 1024,
        maxHeight: 1024,
      });
      let pngBase64: string | undefined;
      try {
        const renderedPhoto = await context.renderAsync();
        try {
          const png = await renderedPhoto.saveAsync({
            format: SaveFormat.PNG,
            base64: true,
          });
          pngBase64 = png.base64;
        } finally {
          renderedPhoto.release();
        }
      } finally {
        context.release();
      }

      if (!pngBase64) throw new Error('Nije moguće pripremiti PNG fotografiju.');

      const updatedStudent = await osobaFacade.uploadOsobaSlika(studentId, pngBase64);
      onImageChange(updatedStudent.slika ?? pngBase64);
      setCameraVisible(false);
      setMessage('Fotografija studenta je spremljena.');
    } catch (error) {
      setMessage(`Greška pri snimanju ili spremanju fotografije. ${getOsobaApiErrorMessage(error)}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Card style={styles.section}>
        <ThemedText type="h2">Fotografija studenta</ThemedText>
        {imageUri ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Prikaži fotografiju studenta"
            onPress={() => setPhotoVisible(true)}
            style={styles.previewButton}
          >
            <Image
              source={{ uri: imageUri }}
              contentFit="cover"
              accessibilityLabel="Fotografija studenta"
              style={styles.preview}
            />
            <ThemedText themeColor="text.secondary">Dodirnite fotografiju za uvećani prikaz.</ThemedText>
          </Pressable>
        ) : (
          <ThemedText themeColor="text.secondary">Student još nema fotografiju.</ThemedText>
        )}
        {message ? (
          <ThemedText
            accessibilityLiveRegion="polite"
            themeColor={message.startsWith('Fotografija') ? 'status.success' : 'status.error'}
          >
            {message}
          </ThemedText>
        ) : null}
        <Button
          title={imageUri ? 'Snimi novu fotografiju' : 'Snimi fotografiju'}
          onPress={() => void openCamera()}
          disabled={isSaving}
        />
      </Card>

      <Modal
        visible={cameraVisible}
        animationType="slide"
        onRequestClose={() => {
          if (!isSaving) setCameraVisible(false);
        }}
      >
        <View style={[styles.cameraScreen, { backgroundColor: theme.background.primary }]}>
          <ThemedText type="h2">Snimi selfie studenta</ThemedText>
          {cameraVisible ? (
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing="front"
              mode="picture"
              onCameraReady={() => setCameraReady(true)}
              onMountError={(event) => setMessage(`Kamera se ne može pokrenuti. ${event.message}`)}
            />
          ) : null}
          {message ? (
            <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
              {message}
            </ThemedText>
          ) : null}
          <View style={styles.cameraActions}>
            <Button
              title="Odustani"
              variant="secondary"
              onPress={() => setCameraVisible(false)}
              disabled={isSaving}
              style={styles.actionButton}
            />
            <Button
              title="Snimi i spremi"
              onPress={() => void takeAndSavePhoto()}
              loading={isSaving}
              disabled={!cameraReady}
              style={styles.actionButton}
            />
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={photoVisible}
        animationType="fade"
        onRequestClose={() => setPhotoVisible(false)}
      >
        <View style={[styles.photoOverlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.photoCard}>
            {imageUri ? (
              <Image
                source={{ uri: imageUri }}
                contentFit="contain"
                accessibilityLabel="Fotografija studenta"
                style={styles.fullPhoto}
              />
            ) : null}
            <Button
              title="Zatvori"
              variant="secondary"
              onPress={() => setPhotoVisible(false)}
            />
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  previewButton: {
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  preview: {
    width: 144,
    height: 144,
    borderRadius: 12,
    backgroundColor: '#808080',
  },
  cameraScreen: {
    flex: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  camera: {
    flex: 1,
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  cameraActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionButton: {
    flex: 1,
  },
  photoOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  photoCard: {
    width: '100%',
    maxWidth: 640,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  fullPhoto: {
    width: '100%',
    height: 480,
  },
});
