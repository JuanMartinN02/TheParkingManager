package com.esw.parkingmanager.dto;

import java.util.List;

// One page of the log, newest first. hasMore tells the screen whether to offer "Load more"
public record AuditPageResponse(List<AuditEntryResponse> entries, boolean hasMore) {
}