package com.frauddetection.controller;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint dédié aux moniteurs d'uptime (cron-job.org, UptimeRobot...) —
 * séparé de /actuator/health qui reste plus riche (utile pour le debug,
 * mais possiblement trop volumineux pour certains outils gratuits qui
 * imposent une limite stricte sur la taille de la réponse surveillée).
 * Réponse texte brut de 4 octets — impossible à faire échouer sur la taille.
 */
@RestController
public class PingController {

    @GetMapping(value = "/ping", produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> ping() {
        return ResponseEntity.ok("pong");
    }
}
