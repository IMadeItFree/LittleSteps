package com.rebelware.littlesteps;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.text.format.DateFormat;
import org.json.*;
import java.util.Date;

/** One inexact system alarm covers every pending entry. A fired reminder never records a dose. */
public final class Reminders extends BroadcastReceiver {
    private static final String CHANNEL="little_steps_reminders";
    private static final String ALARM="com.rebelware.littlesteps.DUE";
    private static final String QUEUE="upcoming";
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("reminders",Context.MODE_PRIVATE);}
    private static PendingIntent alarm(Context c){
        return PendingIntent.getBroadcast(c,52,new Intent(c,Reminders.class).setAction(ALARM),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static boolean allowed(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=nm.getNotificationChannel(CHANNEL);
        return nm.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    private static void post(Context c,JSONObject item){
        if(!allowed(c))return;
        String time=DateFormat.getTimeFormat(c).format(new Date(item.optLong("at")));
        String title=item.optString("title","LittleSteps reminder");
        String body=item.optString("body","Check your reminder in LittleSteps.");
        String id=item.optString("id","at-"+item.optLong("at"));
        Notification.Builder b=new Notification.Builder(c,CHANNEL)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setSmallIcon(R.drawable.notice).setColor(0xff165851)
            .setContentTitle(title).setSubText("Scheduled for "+time)
            .setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(QuickLog.action(c,"medicine",401)).setAutoCancel(true);
        try{c.getSystemService(NotificationManager.class).notify(id,11,b.build());}
        catch(SecurityException ignored){}
    }
    private static void plan(Context c,JSONArray future){
        long first=Long.MAX_VALUE;
        for(int i=0;i<future.length();i++){
            JSONObject obj=future.optJSONObject(i);
            if(obj!=null)first=Math.min(first,obj.optLong("at",Long.MAX_VALUE));
        }
        AlarmManager am=c.getSystemService(AlarmManager.class);
        if(first==Long.MAX_VALUE)am.cancel(alarm(c));
        else{
            NotificationChannel ch=new NotificationChannel(CHANNEL,"Care reminders",NotificationManager.IMPORTANCE_DEFAULT);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,first,alarm(c));
        }
        prefs(c).edit().putString(QUEUE,future.toString()).apply();
    }
    static synchronized boolean replace(Context c,JSONArray items)throws JSONException{
        JSONArray future=new JSONArray();
        long now=System.currentTimeMillis();
        for(int i=0;i<items.length();i++){
            JSONObject obj=items.getJSONObject(i);
            if(obj.getLong("at")>now)future.put(obj);
        }
        // If the app opens before Android dispatches a deferred alarm, preserve its alert.
        JSONArray old=new JSONArray(prefs(c).getString(QUEUE,"[]"));
        dispatchDue(c,old,now);
        if(!future.toString().equals(old.toString())||future.length()!=0)plan(c,future);
        return future.length()!=0;
    }
    private static JSONArray dispatchDue(Context c,JSONArray items,long now){
        JSONArray pending=new JSONArray();
        for(int i=0;i<items.length();i++){
            JSONObject item=items.optJSONObject(i);
            if(item==null)continue;
            long at=item.optLong("at",0);
            if(at>now)pending.put(item);else if(now-at<24*60*60*1000L)post(c,item);
        }
        return pending;
    }
    @Override public void onReceive(Context c,Intent event){
        synchronized(Reminders.class){
            try{
                JSONArray old=new JSONArray(prefs(c).getString(QUEUE,"[]"));
                plan(c,dispatchDue(c,old,System.currentTimeMillis()));
            }catch(JSONException ignored){}
        }
    }
}
