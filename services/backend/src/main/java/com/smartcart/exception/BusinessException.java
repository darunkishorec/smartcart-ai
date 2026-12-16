package com.smartcart.exception;

public class BusinessException extends ApiException {
    public BusinessException(String message) {
        super(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                ErrorCode.BUSINESS_RULE_VIOLATION, message);
    }

    public BusinessException(ErrorCode code, String message) {
        super(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, code, message);
    }
}
