package com.falcon.ofis;

import android.content.Context;
import android.net.*;
import java.net.*;
import java.io.IOException;

public final class FalconWifi {
    static ConnectivityManager manager;

    public static URLConnection open(URL url) throws IOException {
        if (manager != null && url.getHost().matches("[0-9.]+")) {
            InetAddress host = InetAddress.getByName(url.getHost());
            for (Network network : manager.getAllNetworks()) {
                NetworkCapabilities caps = manager.getNetworkCapabilities(network);
                LinkProperties link = manager.getLinkProperties(network);
                if (caps == null || link == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                        || !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN)) continue;
                for (RouteInfo route : link.getRoutes()) {
                    if (!route.isDefaultRoute() && route.matches(host)) {
                        return network.openConnection(url, Proxy.NO_PROXY);
                    }
                }
            }
        }
        return url.openConnection();
    }
}
