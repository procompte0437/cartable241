package com.cartable241.app;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Réveillé par Android toutes les 15 minutes environ, dès qu'il y a du réseau. */
public class AlertsJob extends JobService {

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            Alerts.check(getApplicationContext());
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
