package com.smartcart.session;

import com.smartcart.common.ApiResponse;
import com.smartcart.session.SessionService.SessionResponse;
import com.smartcart.session.SessionService.StartSessionRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sessions")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<SessionResponse>> start(@Valid @RequestBody StartSessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Session started", sessionService.start(request)));
    }

    @GetMapping("/active")
    public ApiResponse<SessionResponse> active() {
        return ApiResponse.ok(sessionService.getActiveForCurrentUser());
    }

    @GetMapping("/{id}")
    public ApiResponse<SessionResponse> get(@PathVariable UUID id) {
        return ApiResponse.ok(sessionService.get(id));
    }

    @PostMapping("/{id}/end")
    public ApiResponse<SessionResponse> end(@PathVariable UUID id) {
        return ApiResponse.ok("Session ended", sessionService.end(id));
    }
}
