package com.taskflow.backend.exception;

public class InvalidTaskSearchException extends RuntimeException {

    public InvalidTaskSearchException(String message) {
        super(message);
    }
}