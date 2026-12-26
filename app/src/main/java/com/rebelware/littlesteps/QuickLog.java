package com.rebelware.littlesteps;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;

public final class QuickLog extends AppWidgetProvider {
    static PendingIntent action(Context c,String action,int key){
        Intent open=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("log",action);
        return PendingIntent.getActivity(c,key,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("quicklog",Context.MODE_PRIVATE);}
    static void update(Context c,JSONObject fields){
        prefs(c).edit().putString("snapshot",fields.toString()).apply();
        AppWidgetManager manager=AppWidgetManager.getInstance(c);
        int[] ids=manager.getAppWidgetIds(new ComponentName(c,QuickLog.class));
        if(ids.length>0)render(c,manager,ids,fields);
    }
    private static void render(Context c,AppWidgetManager manager,int[] ids,JSONObject fields){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.quick_log);
        v.setTextViewText(R.id.profile,fields.optString("name","LittleSteps"));
        v.setTextViewText(R.id.feed,fields.optString("feed","Add"));
        v.setTextViewText(R.id.diaper,fields.optString("diaper","Add"));
        v.setTextViewText(R.id.sleep,fields.optString("sleep","Add"));
        v.setOnClickPendingIntent(R.id.profile,action(c,"",310));
        v.setOnClickPendingIntent(R.id.feed_box,action(c,"bottle",311));
        v.setOnClickPendingIntent(R.id.diaper_box,action(c,"diaper",312));
        v.setOnClickPendingIntent(R.id.sleep_box,action(c,"sleep",313));
        manager.updateAppWidget(ids,v);
    }
    @Override public void onUpdate(Context c,AppWidgetManager manager,int[] ids){
        try{render(c,manager,ids,new JSONObject(prefs(c).getString("snapshot","{}")));}
        catch(JSONException ignored){render(c,manager,ids,new JSONObject());}
    }
}
