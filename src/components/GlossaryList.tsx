// The body of the Learn screen: the label "Glossary" and one card with the eight
// terms. When it is opened for one term, it scrolls to that term.

import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { GlossaryEntry, TermId } from '@/data/glossary';
import { colors, layout } from '@/theme';

import { AppText } from './AppText';
import { Card, Divider } from './Card';

interface GlossaryListProps {
  entries: GlossaryEntry[];
  /** The term to scroll to, when Learn was opened from a chip. */
  focus?: TermId | null;
}

/** Height of one row with its divider, as in Figma (57 + 1). */
const ROW_STEP = 58;

export function GlossaryList({ entries, focus }: GlossaryListProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!focus) return;
    const index = entries.findIndex((entry) => entry.id === focus);
    if (index < 0) return;
    // Bring the row to the top of the list. On most phones the whole list fits and nothing moves.
    scroll.current?.scrollTo({ y: index * ROW_STEP, animated: false });
  }, [focus, entries]);

  return (
    <ScrollView
      ref={scroll}
      style={styles.body}
      contentContainerStyle={styles.content}
      alwaysBounceVertical={false}
      showsVerticalScrollIndicator={false}
    >
      <AppText variant="smallStrong" color={colors.ink2}>
        Glossary
      </AppText>
      <Card>
        {entries.map((entry, index) => (
          <View key={entry.id}>
            {index > 0 ? <Divider /> : null}
            <View style={styles.row} testID={`term-${entry.id}`}>
              <AppText variant="bodyStrong">{entry.term}</AppText>
              <AppText variant="small" color={colors.ink2}>
                {entry.definition}
              </AppText>
            </View>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: { paddingHorizontal: layout.side, paddingTop: 8, paddingBottom: 12, gap: 10 },
  row: { minHeight: 57, paddingHorizontal: 14, paddingVertical: 8, gap: 1 },
});
