package dev.jaopd.treino;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public class WeightWidget extends AppWidgetProvider {
    static final String PREFS = "treino_widget";

    private static String todayLocal() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("America/Sao_Paulo"));
        return f.format(new Date());
    }

    private static String fmt(float v, boolean signed) {
        String s = String.format(new Locale("pt", "BR"), signed ? "%+.1f" : "%.1f", v);
        return s;
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean isToday = todayLocal().equals(p.getString("day", ""));
        boolean hasKg = isToday && p.getBoolean("hasKg", false);

        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_weight);
            v.setTextViewText(R.id.widget_title, hasKg ? "Peso hoje" : "Peso");
            v.setTextViewText(R.id.widget_value, hasKg ? fmt(p.getFloat("kg", 0f), false) + " kg" : "Registrar");
            v.setTextViewText(
                R.id.widget_avg,
                p.getBoolean("hasAvg", false) ? "Média 7 dias: " + fmt(p.getFloat("avg7", 0f), false) + " kg" : "Média 7 dias: —");
            v.setTextViewText(
                R.id.widget_rate,
                p.getBoolean("hasRate", false) ? "Ritmo: " + fmt(p.getFloat("rate", 0f), true) + " kg/sem" : "Ritmo: —");

            Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("treino://peso"));
            open.setPackage(ctx.getPackageName());
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(R.id.widget_root, pi);
            mgr.updateAppWidget(id, v);
        }
        scheduleMidnight(ctx);
    }

    // DATE_CHANGED is not delivered to manifest receivers on Android 8+, so an inexact
    // alarm redraws the widget after midnight in Sao Paulo ("Registrar" for the new day).
    private static void scheduleMidnight(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance(TimeZone.getTimeZone("America/Sao_Paulo"));
        c.add(Calendar.DAY_OF_YEAR, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 5);
        c.set(Calendar.MILLISECOND, 0);
        Intent i = new Intent(ctx, WeightWidget.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        int[] ids = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, WeightWidget.class));
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.set(AlarmManager.RTC, c.getTimeInMillis(), pi);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        String a = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            onUpdate(ctx, mgr, mgr.getAppWidgetIds(new ComponentName(ctx, WeightWidget.class)));
        }
    }
}
