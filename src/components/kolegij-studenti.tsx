import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { getStudentPhotoUri } from '@/components/student-photo';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { StudentUpis } from '@/models/upis';
import { getKolegijErrorMessage } from '@/services/providers/apiKolegijProvider';
import { kolegijFacade } from '@/services/kolegijFacade';

interface KolegijStudentiProps {
  sifraKolegij: number;
}

function formatDatumUpisa(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('hr-HR');
}

export function KolegijStudenti({ sifraKolegij }: KolegijStudentiProps) {
  const theme = useTheme();
  const [studenti, setStudenti] = useState<StudentUpis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [poruka, setPoruka] = useState('');
  const [selectedStudentForPhoto, setSelectedStudentForPhoto] = useState<StudentUpis | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const selectedPhotoUri = getStudentPhotoUri(selectedStudentForPhoto?.slika);

  useEffect(() => {
    let active = true;
    kolegijFacade.getStudenti(sifraKolegij)
      .then((upisani) => {
        if (!active) return;
        setStudenti(upisani);
        setPoruka('');
      })
      .catch((error: unknown) => {
        if (active) {
          setPoruka(`Greška pri dohvaćanju studenata. ${getKolegijErrorMessage(error)}`);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, sifraKolegij]);

  const retryLoad = () => {
    setIsLoading(true);
    setPoruka('');
    setReloadKey((previous) => previous + 1);
  };

  return (
    <Card style={styles.section}>
      <ThemedText type="h2">Upisani studenti</ThemedText>
      {poruka ? (
        <View style={styles.error}>
          <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
            {poruka}
          </ThemedText>
          <Button title="Pokušaj ponovno" variant="secondary" onPress={retryLoad} />
        </View>
      ) : isLoading ? (
        <ThemedText themeColor="text.secondary">Učitavam studente...</ThemedText>
      ) : studenti.length === 0 ? (
        <ThemedText themeColor="text.secondary">
          Na ovaj kolegij još nije upisan nijedan student.
        </ThemedText>
      ) : (
        <View style={styles.studentList}>
          {studenti.map((student) => {
            const photoUri = getStudentPhotoUri(student.slika);
            const initials = `${student.ime[0] ?? ''}${student.prezime[0] ?? ''}`.toUpperCase();

            return (
              <View
                key={student.sifra}
                style={[styles.studentRow, { borderBottomColor: theme.border.subtle }]}
              >
                {photoUri ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Prikaži fotografiju studenta ${student.ime} ${student.prezime}`}
                    onPress={() => setSelectedStudentForPhoto(student)}
                  >
                    <Image
                      source={{ uri: photoUri }}
                      contentFit="cover"
                      accessibilityLabel={`Fotografija studenta ${student.ime} ${student.prezime}`}
                      style={styles.avatar}
                    />
                  </Pressable>
                ) : (
                  <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: theme.accent.muted }]}>
                    <ThemedText themeColor="accent.strong">{initials}</ThemedText>
                  </View>
                )}
                <View style={styles.studentInfo}>
                  <ThemedText type="subtitle">
                    {student.ime} {student.prezime}
                  </ThemedText>
                  <ThemedText themeColor="text.secondary">JMBAG: {student.jmbag}</ThemedText>
                  <ThemedText themeColor="text.secondary">
                    Upis: {formatDatumUpisa(student.datumDodavanja)}
                  </ThemedText>
                </View>
              </View>
            );
          })}
        </View>
      )}
      <Modal
        transparent
        visible={!!selectedStudentForPhoto}
        animationType="fade"
        onRequestClose={() => setSelectedStudentForPhoto(null)}
      >
        <View style={[styles.photoOverlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.photoCard}>
            <ThemedText accessibilityRole="header" type="subtitle">
              {selectedStudentForPhoto?.ime} {selectedStudentForPhoto?.prezime}
            </ThemedText>
            {selectedPhotoUri ? (
              <Image
                source={{ uri: selectedPhotoUri }}
                contentFit="contain"
                accessibilityLabel={`Fotografija studenta ${selectedStudentForPhoto?.ime} ${selectedStudentForPhoto?.prezime}`}
                style={styles.fullPhoto}
              />
            ) : null}
            <Button
              title="Zatvori"
              variant="secondary"
              onPress={() => setSelectedStudentForPhoto(null)}
            />
          </Card>
        </View>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  error: {
    gap: Spacing.two,
  },
  studentList: {
    gap: Spacing.two,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  studentInfo: {
    flex: 1,
    gap: 4,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#808080',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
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
