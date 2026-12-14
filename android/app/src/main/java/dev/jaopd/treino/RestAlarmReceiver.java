package dev.jaopd.treino;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;

/**
 * Rings the end of rest: three beeps on the alarm stream (not muted by silent mode) while holding
 * transient audio focus with ducking, so music from other apps drops in volume and comes back.
 */
public class RestAlarmReceiver extends BroadcastReceiver {

    private static final int BEEPS = 3;
    private static final int BEEP_MS = 350;
    private static final int GAP_MS = 250;

    @Override
    public void onReceive(Context context, Intent intent) {
        final PendingResult result = goAsync();
        final Context ctx = context.getApplicationContext();
        final AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        final AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        final AudioFocusRequest focus = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs).build()
            : null;
        if (focus != null) {
            am.requestAudioFocus(focus);
        } else {
            am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        }

        vibrate(ctx);

        final ToneGenerator tone = new ToneGenerator(AudioManager.STREAM_ALARM, ToneGenerator.MAX_VOLUME);
        final Handler h = new Handler(Looper.getMainLooper());
        for (int i = 0; i < BEEPS; i++) {
            h.postDelayed(() -> tone.startTone(ToneGenerator.TONE_PROP_BEEP2, BEEP_MS), (long) i * (BEEP_MS + GAP_MS));
        }
        h.postDelayed(() -> {
            tone.release();
            if (focus != null) {
                am.abandonAudioFocusRequest(focus);
            } else {
                am.abandonAudioFocus(null);
            }
            result.finish();
        }, (long) BEEPS * (BEEP_MS + GAP_MS) + 300);
    }

    private static void vibrate(Context ctx) {
        Vibrator v = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        long[] pattern = {0, 400, 200, 400};
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            v.vibrate(VibrationEffect.createWaveform(pattern, -1));
        } else {
            v.vibrate(pattern, -1);
        }
    }
}
