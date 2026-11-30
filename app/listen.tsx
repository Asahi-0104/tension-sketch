// Listen first (Figma frames 09, 10, 11; specification section 12.7).
// Two endings of the last four bars. The user picks the one that builds more, with ears only.
//   Ending A: the last four bars as they are.
//   Ending B: the same, with the Dominant (V) in bar 16.
// The reason comes after the choice. No theory is needed to choose.

import { Redirect } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { audio, useAudio, useScreenAudio } from '@/audio';
import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PlayButton } from '@/components/PlayButton';
import { Screen } from '@/components/Screen';
import { Steps } from '@/components/Steps';
import { useGo } from '@/navigation/useGo';
import { useTrack } from '@/state/hooks';
import { useSession } from '@/state/store';
import { colors, Icon, radius, shadowCard } from '@/theme';

type Ending = 'A' | 'B';

/** Which recording each ending plays. */
const RECORDING: Record<Ending, string> = { A: 'last4_before', B: 'last4_c' };

// The two small waveforms of the Figma cards: the heights of 18 strokes, 4 px apart.
// They are decoration, as in the prototype. They are not computed from the audio.
const WAVEFORM: Record<Ending, number[]> = {
  A: [12.3, 12.6, 23.1, 8.6, 11.52, 6.38, 19.66, 11.88, 20, 10.4, 7.96, 15.18, 15.78, 21, 9.3, 6.08, 6.76, 22.78],
  B: [7.06, 15.35, 14.03, 22.04, 8.44, 6.97, 6.32, 22.18, 11.1, 17.73, 7.83, 11.51, 16.99, 16.64, 18.7, 8.18, 10.54, 7.58],
};

export default function ListenScreen() {
  const nav = useGo();
  const track = useTrack();
  const zone = useSession((state) => state.selectedZone);
  const choice = useSession((state) => state.listenChoice);
  const setChoice = useSession((state) => state.setListenChoice);

  useScreenAudio(track.id, [RECORDING.A, RECORDING.B]);
  const snapshot = useAudio();

  // This step follows a lift. Without a lifted zone there is nothing to listen for.
  // The two endings are always the last four bars, whichever zone was lifted.
  if (zone === null) {
    return <Redirect href="/" />;
  }

  const isPlaying = (ending: Ending) => snapshot.playing && snapshot.owner === `listen-${ending}`;
  const togglePlay = (ending: Ending) => {
    if (isPlaying(ending)) audio.stop();
    else audio.play(`listen-${ending}`, RECORDING[ending]);
  };

  const openMoves = () => nav.go('/move/1');

  return (
    <Screen
      gap={14}
      testID="screen-listen"
      appBar={<AppBar title="Listen first" onBack={() => nav.back()} />}
      footer={
        choice === null ? (
          <Button label="Skip this step" kind="quiet" onPress={openMoves} testID="skip-listen" />
        ) : (
          <>
            <Button label="See why it works" onPress={openMoves} testID="see-why" />
            {choice === 'A' ? (
              <Button label="Listen again" kind="secondary" onPress={() => setChoice(null)} testID="listen-again" />
            ) : null}
          </>
        )
      }
    >
      <Steps current="build" />
      <View style={styles.heading}>
        <AppText variant="displayM" accessibilityRole="header">
          Which ending builds more?
        </AppText>
        <AppText variant="small" color={colors.ink2}>
          Play both, then pick one. Use your ears, no theory needed.
        </AppText>
      </View>

      {(['A', 'B'] as Ending[]).map((ending) => {
        const selected = choice === ending;
        return (
          <Pressable
            key={ending}
            accessibilityRole="radio"
            accessibilityLabel={`Ending ${ending}`}
            aria-checked={selected}
            onPress={() => setChoice(ending)}
            style={[
              styles.card,
              // The right choice gets a coral outline, the wrong one a grey outline.
              selected ? [styles.cardSelected, { borderColor: ending === 'B' ? colors.signalStrong : colors.ink3 }] : null,
            ]}
            testID={`ending-${ending}`}
          >
            <PlayButton
              playing={isPlaying(ending)}
              onPress={() => togglePlay(ending)}
              label={`Play ending ${ending}`}
              testID={`play-${ending}`}
            />
            <View style={styles.cardText}>
              <AppText variant="bodyStrong">Ending {ending}</AppText>
              {ending === 'B' && choice === 'A' ? (
                // After a wrong choice, card B says which one builds more.
                <View style={styles.tag} testID="builds-more">
                  <Icon name="check" size={14} color={colors.mint} />
                  <AppText variant="smallStrong" color={colors.mint}>
                    Builds more
                  </AppText>
                </View>
              ) : (
                <AppText variant="small" color={colors.ink2}>
                  Last 4 bars
                </AppText>
              )}
            </View>
            <Waveform heights={WAVEFORM[ending]} />
            <View style={[styles.radio, selected ? styles.radioSelected : null]}>
              {selected ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}

      {choice === 'B' ? (
        <Feedback
          icon="check"
          title="Yes, B builds more tension."
          text="Its last chord sounds unfinished, so your ear wants the drop to finish it. That pull is what tension feels like."
        />
      ) : null}
      {choice === 'A' ? (
        <Feedback
          icon="info"
          title="Not quite. B builds more tension."
          text="Play both again and listen to the last chord. In B it sounds unfinished, like a question waiting for its answer."
        />
      ) : null}
    </Screen>
  );
}

function Waveform({ heights }: { heights: number[] }) {
  const d = heights.map((height, index) => `M${2 + index * 4} ${14 - height / 2}V${14 + height / 2}`).join('');
  return (
    <Svg width={70} height={28}>
      <Path d={d} stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Feedback({ icon, title, text }: { icon: 'check' | 'info'; title: string; text: string }) {
  return (
    <View style={styles.feedback} testID="listen-feedback">
      <Icon name={icon} size={22} color={icon === 'check' ? colors.mint : colors.signalStrong} />
      <View style={styles.feedbackText}>
        <AppText variant="bodyStrong" testID="feedback-title">
          {title}
        </AppText>
        <AppText variant="small" color={colors.ink2}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.card,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadowCard,
  },
  // The outline takes layout space, as in Figma: a selected card is 3 px taller.
  cardSelected: { borderWidth: 1.5 },
  cardText: { flex: 1, gap: 2 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.ink3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.signalStrong },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.signalStrong },
  feedback: {
    backgroundColor: colors.bgRaised,
    borderRadius: radius.card,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  feedbackText: { flex: 1, gap: 4 },
});
