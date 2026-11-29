package com.grash.dto.portal;

import com.grash.dto.FileShowDTO;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PortalWorkOrderCommentDTO {
    private Long id;
    private String authorName;
    private String content;
    private Date createdAt;
    private List<FileShowDTO> files = new ArrayList<>();
}
