package de.mu1989.malstube;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Collections;

/** Bruecke fuer assets/app.js: je Bild eine Datei <id>.json (Inhalt) und <id>.txt (kleine Vorschau als data-URL). */
final class Ablage {
    private final Activity akt;
    private final File ordner;
    private WebView druckWeb;       // muss leben, bis der Druckauftrag uebergeben ist

    Ablage(Activity a) {
        akt = a;
        ordner = new File(a.getFilesDir(), "bilder");
        ordner.mkdirs();
    }

    private File datei(String id, String endung) {
        if (!id.matches("b\\d+")) throw new IllegalArgumentException("id");
        return new File(ordner, id + endung);
    }

    private static String lies(File f) throws IOException { return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); }

    /** Erst vollstaendig daneben schreiben, dann umbenennen: ein Stromausfall zerstoert so kein vorhandenes Bild. */
    private static void schreib(File f, String t) throws IOException {
        File neu = new File(f.getPath() + ".neu");
        try (FileOutputStream o = new FileOutputStream(neu)) { o.write(t.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); }
        if (!neu.renameTo(f)) throw new IOException("umbenennen");
    }

    /** Alle Bilder, das neueste zuerst. */
    @JavascriptInterface public String liste() {
        String[] n = ordner.list((d, name) -> name.endsWith(".json"));
        if (n == null) return "[]";
        Arrays.sort(n, Collections.reverseOrder());
        JSONArray a = new JSONArray();
        for (String s : n) a.put(s.substring(0, s.length() - 5));
        return a.toString();
    }

    @JavascriptInterface public String lesen(String id) {
        try { return lies(datei(id, ".json")); } catch (IOException e) { return "null"; }
    }

    @JavascriptInterface public String vorschau(String id) {
        try { return lies(datei(id, ".txt")); } catch (IOException e) { return ""; }
    }

    @JavascriptInterface public boolean speichern(String id, String inhalt, String vorschau) {
        try { schreib(datei(id, ".txt"), vorschau); schreib(datei(id, ".json"), inhalt); return true; } catch (IOException e) { return false; }
    }

    @JavascriptInterface public void loeschen(String id) {
        datei(id, ".json").delete();
        datei(id, ".txt").delete();
    }

    /** Ab Android 10 geht das ohne Berechtigung. */
    @JavascriptInterface public boolean kannFotos() { return Build.VERSION.SDK_INT >= 29; }

    @JavascriptInterface public boolean inFotos(String name, String datenUrl) {
        if (!kannFotos()) return false;
        ContentResolver r = akt.getContentResolver();
        ContentValues w = new ContentValues();
        w.put(MediaStore.Images.Media.DISPLAY_NAME, name + ".jpg");
        w.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        w.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Malstube");
        Uri u = null;
        try {
            u = r.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, w);
            if (u == null) return false;
            try (OutputStream o = r.openOutputStream(u)) { o.write(Base64.decode(datenUrl.substring(datenUrl.indexOf(',') + 1), Base64.DEFAULT)); }
            return true;
        } catch (Exception e) {
            if (u != null) r.delete(u, null, null);
            return false;
        }
    }

    @JavascriptInterface public void drucken(String name, String datenUrl, boolean quer) {
        akt.runOnUiThread(() -> {
            druckWeb = new WebView(akt);
            druckWeb.setWebViewClient(new WebViewClient() {
                @Override public void onPageFinished(WebView v, String url) {
                    PrintManager pm = (PrintManager) akt.getSystemService(Activity.PRINT_SERVICE);
                    if (pm == null) return;
                    PrintAttributes.MediaSize a4 = PrintAttributes.MediaSize.ISO_A4;
                    pm.print(name, v.createPrintDocumentAdapter(name),
                        new PrintAttributes.Builder().setMediaSize(quer ? a4.asLandscape() : a4.asPortrait()).build());
                }
            });
            druckWeb.loadDataWithBaseURL(null, "<html><body style='margin:0'><img style='display:block;margin:auto;max-width:100%;max-height:96vh' src='" + datenUrl + "'></body></html>", "text/html", "utf-8", null);
        });
    }

    /** Zurueck zum Startbildschirm des Geraets. */
    @JavascriptInterface public void beenden() { akt.runOnUiThread(akt::finish); }
}
