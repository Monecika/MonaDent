package com.monadent.domain.models.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import com.monadent.domain.enums.ToothCondition;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "visit_diagnoses")
@Data
@NoArgsConstructor
public class VisitDiagnosis {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID visitId;

    private UUID legacySourceHistoryId;

    private UUID patientToothId;

    private Integer toothNumber;

    @NotNull
    @Column(nullable = false)
    private String diagnosisName;

    private String diagnosisCode;

    @Enumerated(EnumType.STRING)
    private ToothCondition toothCondition;

    private String codeSystem;

    private String diagnosisCategory;

    private String classificationSystem;

    private String classification;

    @Column(columnDefinition = "text")
    private String affectedArea;

    @Column(columnDefinition = "text")
    private String notes;

    private UUID diagnosedBy;

    private UUID recordedBy;

    @NotNull
    private OffsetDateTime diagnosedAt;

    @Column(nullable = false)
    private String clinicalStatus = "ACTIVE";

    private OffsetDateTime resolvedAt;

    private UUID resolvedBy;

    private UUID resolvedInVisitId;

    @CreationTimestamp
    private OffsetDateTime createdAt;
}
