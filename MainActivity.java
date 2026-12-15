package local.leaf.ledger;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.graphics.Color;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private WebView page;
    private AtomicFile store;
    private File pending;
    private static final int LIMIT=12*1024*1024;
    private static final String EXCEL="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        store=new AtomicFile(new File(getFilesDir(),"ledger.json"));
        pending=new File(getCacheDir(),"outgoing.bin");
        int paper=Color.rgb(247,248,244);
        Window w=getWindow();
        w.setStatusBarColor(paper);
        w.setNavigationBarColor(paper);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(paper);
        root.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        page=new WebView(this);
        page.setWebChromeClient(new WebChromeClient());
        root.addView(page);
        setContentView(root);
        WebSettings s=page.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setTextZoom(100);
        page.setBackgroundColor(paper);
        page.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if(r.getUrl().toString().startsWith("file:///android_asset/"))return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView view,String url){deliver();}
        });
        page.addJavascriptInterface(new Bridge(),"Device");
        page.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onBackPressed(){
        page.evaluateJavascript("window.back ? back() : false",result->{
            if(!"true".equals(result))moveTaskToBack(true);
        });
    }

    private void notice(String text){
        runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_LONG).show());
    }
    private void choose(Intent i,int code){
        runOnUiThread(()->{
            try {startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE),code);}
            catch(Exception e){notice("无法打开系统文件选择器");}
        });
    }
    public final class Bridge {
        @JavascriptInterface public synchronized String read(){
            try {return new String(store.readFully(),StandardCharsets.UTF_8);}
            catch(FileNotFoundException e){return store.getBaseFile().exists()?"!":"";}
            catch(IOException e){return "!";}
        }
        @JavascriptInterface public synchronized boolean save(String data){
            byte[] bytes=data.getBytes(StandardCharsets.UTF_8);
            if(bytes.length>LIMIT)return false;
            FileOutputStream out=null;
            try{
                new JSONObject(data).getJSONArray("books");
                out=store.startWrite();
                out.write(bytes);
                store.finishWrite(out);
                return true;
            } catch(Exception e){if(out!=null)store.failWrite(out);return false;}
        }
        @JavascriptInterface public void send(String payload,String name){
            try(FileOutputStream out=new FileOutputStream(pending)){
                byte[] data=Base64.decode(payload,Base64.DEFAULT);
                if(data.length>LIMIT)throw new IOException();
                out.write(data);
            } catch(Exception e){notice("导出准备失败，请检查存储空间和文件大小");return;}
            choose(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(EXCEL).putExtra(Intent.EXTRA_TITLE,name),1);
        }
        @JavascriptInterface public void pick(){
            choose(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"),2);
        }
    }
    private String incoming;
    private void deliver(){
        if(incoming==null)return;
        String payload=incoming;
        incoming=null;
        page.evaluateJavascript("window.receive ? receive('"+payload+"') : false",ok->{
            if(!"true".equals(ok))notice("页面已切换，请重新选择文件导入");
        });
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(result!=RESULT_OK||data==null||data.getData()==null){
            if(code==1)pending.delete();
            return;
        }
        new Thread(()->{
            byte[] buf=new byte[32768];
            try{
                if(!"content".equals(data.getData().getScheme()))throw new IOException();
                if(code==1){
                    try(InputStream in=new FileInputStream(pending);
                        OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
                        int n;
                        while((n=in.read(buf))!=-1)out.write(buf,0,n);
                    }
                    notice("文件已保存");
                } else if(code==2){
                    try(InputStream in=getContentResolver().openInputStream(data.getData())){
                        ByteArrayOutputStream out=new ByteArrayOutputStream();
                        int n;
                        while((n=in.read(buf))!=-1){
                            if(out.size()+n>LIMIT)throw new IOException();
                            out.write(buf,0,n);
                        }
                        String encoded=Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
                        runOnUiThread(()->{incoming=encoded;deliver();});
                    }
                }
            } catch(Exception e){notice("文件读写失败，请检查权限、可用空间和 12 MB 限制");}
            finally{if(code==1)pending.delete();}
        }).start();
    }
}
