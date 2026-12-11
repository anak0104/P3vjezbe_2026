import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { getStudentPhotoUri } from '@/components/student-photo';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import type { Osoba } from '@/models/osoba';
import { getOsobaApiErrorMessage } from '@/services/providers/apiOsobaProvider';
import { osobaFacade } from '@/services/osobaFacade';

const STUDENTS_PAGE_SIZE = 50;
const SLIDE_DURATION_MS = 850;
const SLIDE_HOLD_MS = 3500;

export function StudentPhotoSlideshow() {
  const reduceMotion = useReducedMotion();
  const [translateX] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));
  const [photos, setPhotos] = useState<Osoba[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [frameWidth, setFrameWidth] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPhotos = useCallback(async (isActive: () => boolean) => {
    try {
      const allPhotos: Osoba[] = [];
      let page = 0;
      let last = false;

      while (!last && isActive()) {
        const result = await osobaFacade.getOsobePage(
          page,
          STUDENTS_PAGE_SIZE,
          '',
          page === 0
        );
        allPhotos.push(...result.data.filter((student) => !!student.slika));
        last = result.last;

        if (!last) {
          const nextPage = result.page + 1;
          if (nextPage <= page) {
            throw new Error('Poslužitelj nije vratio ispravnu paginaciju studenata.');
          }
          page = nextPage;
        }
      }

      if (isActive()) {
        setPhotos(allPhotos);
        setError('');
      }
    } catch (loadError) {
      if (isActive()) setError(getOsobaApiErrorMessage(loadError));
    } finally {
      if (isActive()) setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadPhotos(() => active);
      return () => {
        active = false;
      };
    }, [loadPhotos])
  );

  useEffect(() => {
    if (photos.length < 2 || frameWidth <= 0) {
      translateX.setValue(0);
      opacity.setValue(1);
      return;
    }

    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    let animation: Animated.CompositeAnimation | undefined;
    let nextIndex = 1;

    const showNextPhoto = () => {
      if (!active) return;

      setCurrentIndex(nextIndex);
      if (reduceMotion) {
        timeout = setTimeout(() => {
          nextIndex = (nextIndex + 1) % photos.length;
          showNextPhoto();
        }, SLIDE_HOLD_MS + SLIDE_DURATION_MS);
        return;
      }

      translateX.setValue(-frameWidth);
      opacity.setValue(0.75);
      animation = Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: SLIDE_DURATION_MS,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: SLIDE_DURATION_MS,
          useNativeDriver: true,
        }),
      ]);
      animation.start(({ finished }) => {
        if (!finished || !active) return;
        nextIndex = (nextIndex + 1) % photos.length;
        timeout = setTimeout(showNextPhoto, SLIDE_HOLD_MS);
      });
    };

    timeout = setTimeout(showNextPhoto, SLIDE_HOLD_MS);
    return () => {
      active = false;
      clearTimeout(timeout);
      animation?.stop();
      translateX.stopAnimation();
      opacity.stopAnimation();
    };
  }, [frameWidth, opacity, photos, reduceMotion, translateX]);

  const currentSlideIndex = photos.length ? currentIndex % photos.length : 0;
  const currentStudent = photos[currentSlideIndex];
  const imageUri = getStudentPhotoUri(currentStudent?.slika);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="h2">Studentske fotografije</ThemedText>
        {photos.length > 0 ? (
          <ThemedText themeColor="text.secondary">
            {currentSlideIndex + 1} / {photos.length}
          </ThemedText>
        ) : null}
      </View>

      {isLoading ? (
        <ThemedText themeColor="text.secondary">Učitavam spremljene fotografije...</ThemedText>
      ) : error ? (
        <View style={styles.message}>
          <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
            Fotografije se ne mogu učitati. {error}
          </ThemedText>
          <Button
            title="Pokušaj ponovno"
            variant="secondary"
            disabled={isLoading}
            onPress={() => {
              setIsLoading(true);
              void loadPhotos(() => true);
            }}
          />
        </View>
      ) : photos.length === 0 ? (
        <ThemedText themeColor="text.secondary">
          Još nema spremljenih studentskih fotografija.
        </ThemedText>
      ) : (
        <>
          <View
            accessibilityLabel={`Fotografija studenta ${currentStudent?.ime} ${currentStudent?.prezime}`}
            onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}
            style={styles.frame}
          >
            {imageUri ? (
              <Animated.View
                style={[
                  styles.animatedSlide,
                  { opacity, transform: [{ translateX }] },
                ]}
              >
                <Image
                  source={{ uri: imageUri }}
                  contentFit="cover"
                  accessibilityLabel={`Fotografija studenta ${currentStudent?.ime} ${currentStudent?.prezime}`}
                  style={styles.image}
                />
              </Animated.View>
            ) : null}
            <View pointerEvents="none" style={styles.caption}>
              <ThemedText style={styles.captionText}>
                {currentStudent?.ime} {currentStudent?.prezime}
              </ThemedText>
            </View>
          </View>
          <ThemedText themeColor="text.secondary" type="caption">
            Spremljene fotografije svih studenata izmjenjuju se automatski.
          </ThemedText>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  message: {
    gap: Spacing.two,
  },
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 360,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#808080',
  },
  animatedSlide: {
    ...StyleSheet.absoluteFill,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: Spacing.three,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  captionText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
