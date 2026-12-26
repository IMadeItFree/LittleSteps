package com.rebelware.littlesteps;

import static org.junit.Assert.*;
import android.content.Intent;
import android.view.ViewGroup;
import android.webkit.WebView;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowLooper;
import org.robolectric.shadows.ShadowWebView;
import org.robolectric.shadow.api.Shadow;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=36)
public class StartupTest {
    private void verifyScreen(MainActivity activity) throws Exception {
        ShadowLooper.idleMainLooper();
        ViewGroup root=activity.findViewById(android.R.id.content);
        assertNotNull(root);
        ViewGroup frame=(ViewGroup)root.getChildAt(0);
        assertTrue(frame.isAttachedToWindow());
        WebView web=(WebView)frame.getChildAt(0);
        assertNotNull(web);
        ShadowWebView simulated=Shadow.extract(web);
        assertEquals("https://appassets.androidplatform.net/index.html",simulated.getLastLoadedUrl());
        assertTrue(web.getSettings().getJavaScriptEnabled());
        MainActivity.Bridge bridge=(MainActivity.Bridge)simulated.getJavascriptInterface("Native");
        assertNotNull(bridge);
        bridge.night(true);
        bridge.night(false);
        ShadowLooper.idleMainLooper();
        for(String name:new String[]{"index.html","app.js","core.js","art.js","style.css","nara.js","transfer.js"}){
            try(java.io.InputStream is=activity.getAssets().open(name)){assertTrue(is.read()!=-1);}
        }
    }
    @Test public void coldLaunchAndRecreate() throws Exception {
        Intent intent=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                .setClass(RuntimeEnvironment.getApplication(),MainActivity.class);
        try(ActivityController<MainActivity> c=Robolectric.buildActivity(MainActivity.class,intent)){
            c.setup();
            verifyScreen(c.get());
            c.recreate();
            verifyScreen(c.get());
        }
    }
}
