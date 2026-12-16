package com.smartcart.exception;

public class ResourceNotFoundException extends ApiException {
    public ResourceNotFoundException(String resource, Object id) {
        super(org.springframework.http.HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND,
                resource + " not found: " + id);
    }

    public ResourceNotFoundException(String message) {
        super(org.springframework.http.HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
    }
}
