package com.rebelware.littlesteps;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.*;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    private static final String BASE="https://appassets.androidplatform.net/";
    private static final int PICK_NARA=301,PICK_BACKUP=302,PICK_PHOTO=303,EXPORT=304,PERMISSION=305;
    private static final int MIB=1024*1024;
    private static final Object FILE_LOCK=new Object();
    private static final ExecutorService WORKER=Executors.newSingleThreadExecutor();
    private final ArrayDeque<Runnable> pending=new ArrayDeque<>();
    private final ConcurrentMap<String,String> payloads=new ConcurrentHashMap<>();
    private FrameLayout frame;
    private WebView web,printView;
    private boolean ready,canSave=true,askedNotifications;
    private boolean pickerActive,nightMode;
    private String exportText;
    private AtomicFile state;

    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);
        state=new AtomicFile(new File(getNoBackupFilesDir(),"family.json"));
        Window window=getWindow();
        frame=new FrameLayout(this);
        if(Build.VERSION.SDK_INT>=30)window.setDecorFitsSystemWindows(false);
        if(Build.VERSION.SDK_INT>=29)window.setNavigationBarContrastEnforced(false);
        if(Build.VERSION.SDK_INT>=30)frame.setOnApplyWindowInsetsListener((v,in)->{
            Insets bars=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(frame);
        // Install the decor first. The system bar controller belongs to an attached view.
        setNight(false);
        web=new WebView(this);
        web.setBackgroundColor(0xfffff9f2);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        lock(web,true);
        web.setWebViewClient(new Assets());
        web.addJavascriptInterface(new Bridge(),"Native");
        web.loadUrl(BASE+"index.html");
        if(saved==null)shortcut(getIntent());
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::onBackPressed);
    }

    private void setNight(boolean dark){
        nightMode=dark;
        int bg=dark?Color.BLACK:0xfffff9f2;
        frame.setBackgroundColor(bg);
        Window w=getWindow();
        w.setStatusBarColor(bg);w.setNavigationBarColor(bg);
        if(frame.isAttachedToWindow())applyBarAppearance();
        else frame.post(this::applyBarAppearance);
    }

    private void applyBarAppearance(){
        if(isDestroyed()||!frame.isAttachedToWindow())return;
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController ctrl=frame.getWindowInsetsController();
            int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(ctrl!=null)ctrl.setSystemBarsAppearance(nightMode?0:mask,mask);
        }else getWindow().getDecorView().setSystemUiVisibility(nightMode?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    private static void lock(WebView view,boolean scripts){
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(scripts);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setDomStorageEnabled(false);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        if(Build.VERSION.SDK_INT>=33)s.setAlgorithmicDarkeningAllowed(false);
    }

    /** Only GET requests to files packaged inside the application are served. */
    private class Assets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
        @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
            Uri u=r.getUrl();String p=u.getPath();
            if("GET".equals(r.getMethod())&&u.toString().startsWith(BASE)&&p!=null&&
                p.matches("/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+\\.[a-zA-Z0-9]+")){
                String ext=p.substring(p.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
                String mime;
                switch(ext){
                    case "js": mime="application/javascript";break;
                    case "html": mime="text/html";break;
                    case "css": mime="text/css";break;
                    case "json": mime="application/json";break;
                    case "ttf":case "woff":case "woff2":case "otf":mime="font/"+ext;break;
                    case "svg": mime="image/svg+xml";break;
                    case "png":case "webp":case "jpeg":case "jpg":mime="image/"+(ext.equals("jpg")?"jpeg":ext);break;
                    default:return empty();
                }
                try{
                    return new WebResourceResponse(mime,mime.startsWith("font")||mime.startsWith("image")?null:"UTF-8",getAssets().open(p.substring(1)));
                }catch(IOException ignored){}
            }
            return empty();
        }
        @Override public void onPageFinished(WebView w,String url){
            if(!url.equals(BASE+"index.html"))return;
            ready=true;
            while(!pending.isEmpty())pending.remove().run();
        }
        @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
            ready=false;frame.removeView(v);v.destroy();web=null;recreate();return true;
        }
    }
    private static WebResourceResponse empty(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
    }

    // Pass external data through an opaque one-use key. The source text of the
    // evaluated script never contains imported content or notification fields.
    private void event(String kind,String text){
        runOnUiThread(()->{
            if(isDestroyed()||isFinishing()||web==null)return;
            Runnable deliver=()->{
                String id=UUID.randomUUID().toString();
                payloads.put(id,text);
                String get="Native.take('"+id+"')";
                String js;
                switch(kind){
                    case "nara":case "photo":case "backup":js="window.receiveFile('"+kind+"',"+get+")";break;
                    case "shortcut":js="window.shortcut("+get+")";break;
                    default:js="window.notice("+get+")";
                }
                web.evaluateJavascript(js,x->payloads.remove(id));
            };
            if(ready)deliver.run();else pending.add(deliver);
        });
    }
    private void notice(String message){event("notice",message);}
    private void shortcut(Intent i){
        String k=i.getStringExtra("log");
        if("sleep".equals(k)||"diaper".equals(k)||"bottle".equals(k)||"medicine".equals(k))event("shortcut",k);
    }
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);shortcut(i);}
    @Override public void onBackPressed(){
        if(!ready||web==null){moveTaskToBack(true);return;}
        web.evaluateJavascript("Boolean(window.androidBack && window.androidBack())",r->{if(!"true".equals(r))moveTaskToBack(true);});
    }

    public final class Bridge {
        @JavascriptInterface public String take(String key){return payloads.remove(key);}
        @JavascriptInterface public String load(){
            synchronized(FILE_LOCK){
                try{
                    return new String(state.readFully(),StandardCharsets.UTF_8);
                }catch(FileNotFoundException absent){
                    if(!state.getBaseFile().exists())return null;
                }catch(IOException ignored){}
                canSave=false;
                notice("Couldn’t read your records. Changes are disabled until you reopen LittleSteps.");
                return null;
            }
        }
        @JavascriptInterface public boolean save(String json){
            synchronized(FILE_LOCK){
                if(!canSave||json==null||json.isEmpty())return false;
                FileOutputStream out=null;
                try{
                    out=state.startWrite();
                    out.write(json.getBytes(StandardCharsets.UTF_8));
                    state.finishWrite(out);
                    return true;
                }catch(IOException e){
                    if(out!=null)state.failWrite(out);
                    notice("Couldn’t save changes. Check free space on this device.");
                    return false;
                }
            }
        }
        @JavascriptInterface public void pick(String mode){runOnUiThread(()->pickDocument(mode));}
        @JavascriptInterface public void exportFile(String name,String text){runOnUiThread(()->createFile(name,text));}
        @JavascriptInterface public void print(String html){runOnUiThread(()->printReport(html));}
        @JavascriptInterface public void widget(String json){
            try{QuickLog.update(MainActivity.this,new JSONObject(json));}
            catch(Exception e){notice("Couldn’t refresh the home screen widget.");}
        }
        @JavascriptInterface public void night(boolean enabled){runOnUiThread(()->setNight(enabled));}
        @JavascriptInterface public void reminders(String json){
            try{
                JSONArray items=new JSONArray(json);
                boolean any=Reminders.replace(MainActivity.this,items);
                if(any)runOnUiThread(MainActivity.this::ensureNotifications);
            }catch(Exception e){notice("Couldn’t schedule reminders. Open LittleSteps again.");}
        }
        @JavascriptInterface public boolean notificationsEnabled(){
            return Reminders.allowed(MainActivity.this);
        }
        @JavascriptInterface public void notificationSettings(){
            runOnUiThread(()->{
                try{startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
                catch(RuntimeException e){notice("Open Android Settings to change notifications.");}
            });
        }
    }

    private void ensureNotifications(){
        if(isFinishing()||isDestroyed()||askedNotifications)return;
        if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            askedNotifications=true;
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},PERMISSION);
        }else if(!Reminders.allowed(this)){
            askedNotifications=true;
            notice("Notifications are off. Allow them in Android settings to see reminders.");
        }
    }
    @Override public void onRequestPermissionsResult(int req,String[] perms,int[] results){
        super.onRequestPermissionsResult(req,perms,results);
        if(req==PERMISSION&&(results.length==0||results[0]!=PackageManager.PERMISSION_GRANTED))
            notice("Notifications are off. Enable them in Android settings for reminders.");
    }

    private void pickDocument(String mode){
        if(pickerActive)return;
        int request;
        switch(mode){
            case "photo":request=PICK_PHOTO;break;
            case "nara":request=PICK_NARA;break;
            case "backup":request=PICK_BACKUP;break;
            default:return;
        }
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(request==PICK_PHOTO?"image/*":"*/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        launchPicker(intent,request);
    }
    private void createFile(String name,String text){
        if(pickerActive||text==null)return;
        String file=name==null?"LittleSteps.json":name.replaceAll("[^a-zA-Z0-9_. -]","_");
        String mime=file.endsWith(".csv")?"text/csv":file.endsWith(".json")?"application/json":"application/octet-stream";
        exportText=text;
        launchPicker(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime).putExtra(Intent.EXTRA_TITLE,file),EXPORT);
    }
    private void launchPicker(Intent i,int request){
        try{pickerActive=true;startActivityForResult(i,request);}
        catch(RuntimeException e){pickerActive=false;exportText=null;notice("The Android document picker is unavailable.");}
    }
    @Override protected void onActivityResult(int request,int result,Intent i){
        super.onActivityResult(request,result,i);
        if(request<PICK_NARA||request>EXPORT)return;
        pickerActive=false;
        String text=exportText;exportText=null;
        if(result!=RESULT_OK||i==null||i.getData()==null)return;
        Uri uri=i.getData();
        if(!"content".equals(uri.getScheme())){notice("Please select a document using Files.");return;}
        WORKER.execute(()->{
            try{
                if(request==EXPORT){
                    if(text==null){notice("Export interrupted. Please start the export again.");return;}
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        out.write(text.getBytes(StandardCharsets.UTF_8));
                    }
                    notice("File saved.");
                }else if(request==PICK_PHOTO)event("photo",resizePhoto(uri));
                else event(request==PICK_NARA?"nara":"backup",readDocument(uri));
            }catch(TooBig e){notice("File too large. Choose one smaller than 56 MB.");}
            catch(Exception e){notice(request==EXPORT?"Couldn’t save the file. Choose another destination.":"Couldn’t read that file. Try another copy.");}
            catch(OutOfMemoryError e){notice("Not enough memory. Close other apps or choose a smaller file.");}
        });
    }
    private static final class TooBig extends IOException {}
    private InputStream open(Uri u)throws IOException{
        InputStream input=getContentResolver().openInputStream(u);
        if(input==null)throw new FileNotFoundException();
        return input;
    }
    private String readDocument(Uri uri)throws IOException{
        try(InputStream in=open(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] chunk=new byte[32*1024];int n;
            while((n=in.read(chunk))!=-1){
                if(n+out.size()>56*MIB)throw new TooBig();
                out.write(chunk,0,n);
            }
            byte[] data=out.toByteArray();
            if(data.length>1&&((data[0]==-1&&data[1]==-2)||(data[0]==-2&&data[1]==-1)))
                return new String(data,StandardCharsets.UTF_16);
            int skip=data.length>2&&data[0]==-17&&data[1]==-69&&data[2]==-65?3:0;
            return new String(data,skip,data.length-skip,StandardCharsets.UTF_8);
        }
    }
    private String resizePhoto(Uri uri)throws IOException{
        BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;
        try(InputStream in=open(uri)){BitmapFactory.decodeStream(in,null,options);}
        if(options.outWidth<=0||options.outHeight<=0)throw new IOException();
        int side=Math.max(options.outWidth,options.outHeight);
        options.inSampleSize=1;options.inJustDecodeBounds=false;
        while(side/options.inSampleSize>=1920)options.inSampleSize*=2;
        int rotation=0;boolean flip=false;
        try(InputStream in=open(uri)){
            ExifInterface exif=new ExifInterface(in);
            switch(exif.getAttributeInt(ExifInterface.TAG_ORIENTATION,ExifInterface.ORIENTATION_NORMAL)){
                case 2:flip=true;break;
                case 3:rotation=180;break;
                case 4:flip=true;rotation=180;break;
                case 5:flip=true;rotation=270;break;
                case 6:rotation=90;break;
                case 7:flip=true;rotation=90;break;
                case 8:rotation=270;break;
            }
        }catch(IOException ignored){}
        Bitmap source;
        try(InputStream in=open(uri)){source=BitmapFactory.decodeStream(in,null,options);}
        if(source==null)throw new IOException();
        float scale=Math.min(1f,960f/Math.max(source.getWidth(),source.getHeight()));
        Matrix matrix=new Matrix();matrix.setScale(flip?-scale:scale,scale);matrix.postRotate(rotation);
        Bitmap small=Bitmap.createBitmap(source,0,0,source.getWidth(),source.getHeight(),matrix,true);
        if(small!=source)source.recycle();
        try{
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            for(int quality:new int[]{81,68,53,40}){
                bytes.reset();
                if(!small.compress(Bitmap.CompressFormat.JPEG,quality,bytes))throw new IOException();
                if(bytes.size()<=130*1024)break;
            }
            return "data:image/jpeg;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP);
        }finally{small.recycle();}
    }

    private void printReport(String html){
        if(html==null||html.isEmpty())return;
        PrintManager pm=(PrintManager)getSystemService(Context.PRINT_SERVICE);
        if(pm==null){notice("Android printing is unavailable.");return;}
        if(printView!=null)printView.destroy();
        printView=new WebView(this);
        lock(printView,false);
        printView.setWebViewClient(new WebViewClient(){
            boolean prompted;
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){return empty();}
            @Override public void onPageFinished(WebView v,String url){
                if(prompted||isFinishing()||isDestroyed()||v!=printView)return;
                prompted=true;
                try{
                    String n="LittleSteps report";
                    pm.print(n,v.createPrintDocumentAdapter(n),new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                }catch(RuntimeException e){notice("Couldn’t open Android printing.");}
            }
        });
        printView.loadDataWithBaseURL(BASE,html,"text/html","UTF-8",null);
    }
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onDestroy(){
        ready=false;
        if(web!=null){frame.removeView(web);web.removeJavascriptInterface("Native");web.destroy();web=null;}
        if(printView!=null){printView.destroy();printView=null;}
        pending.clear();payloads.clear();exportText=null;
        super.onDestroy();
    }
}
