"use client";

import { useSyncExternalStore } from "react";

import { Setting } from "@/components/settings/settings-layout";
import { Switch } from "@/components/ui/switch";

import { canVibrate, useMoneyHaptics, useMoneySound } from "./feedback";

const never = () => () => undefined;

/**
 * The money moment's off switches, on this device (direction.md 7.11): the sound money makes as
 * it lands, and, where the device can vibrate, the taps a hold makes as it arms and lands.
 */
export function MoneyFeedback() {
  const [sound, setSound] = useMoneySound();
  const [haptics, setHaptics] = useMoneyHaptics();
  const vibrates = useSyncExternalStore(never, canVibrate, () => false);
  return (
    <>
      <Setting
        id="setting-money-sound"
        inline
        label="Sound when money lands"
        tip="A soft chime as a move you allowed lands, on this device only"
      >
        <Switch aria-label="Sound when money lands" checked={sound} onCheckedChange={setSound} />
      </Setting>
      {vibrates ? (
        <Setting
          id="setting-money-haptics"
          inline
          label="Vibrate when you allow"
          tip="A tap as a hold arms and as money lands, on this device only"
        >
          <Switch
            aria-label="Vibrate when you allow"
            checked={haptics}
            onCheckedChange={setHaptics}
          />
        </Setting>
      ) : null}
    </>
  );
}
