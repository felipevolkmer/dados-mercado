import React from 'react';
import { View } from 'react-native';
import { c } from './ui';

export function Logo({ big }: { big?: boolean }) {
  const s = big ? 44 : 34;
  return (
    <View style={{ width: s, height: s, borderRadius: big ? 11 : 9, backgroundColor: c.navy, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: s * 0.08, paddingBottom: s * 0.18 }}>
      <View style={{ width: s * 0.13, height: s * 0.3, backgroundColor: '#fff', borderRadius: 1 }} />
      <View style={{ width: s * 0.13, height: s * 0.48, backgroundColor: '#fff', borderRadius: 1 }} />
      <View style={{ width: s * 0.13, height: s * 0.64, backgroundColor: c.acc, borderRadius: 1 }} />
    </View>
  );
}

