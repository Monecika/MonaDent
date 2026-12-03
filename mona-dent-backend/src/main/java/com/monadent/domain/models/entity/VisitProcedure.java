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
import com.monadent.domain.enums.ToothRestoration;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "visit_procedures")
@Data
@NoArgsConstructor
public class VisitProcedure {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotNull
    private UUID visitId;

    private UUID patientToothId;

    private Integer toothNumber;

    private UUID diagnosisId;

    private UUID treatmentPlanItemId;

    @NotNull
    @Column(nullable = false)
    private String procedureName;

    private String procedureCode;

    @Enumerated(EnumType.STRING)
    private ToothRestoration resultingRestoration;

    private String codeSystem;

    @Column(columnDefinition = "text")
    private String affectedArea;

    @Column(columnDefinition = "text")
    private String materials;

    @Column(columnDefinition = "text")
    private String outcome;

    @Column(columnDefinition = "text")
    private String notes;

    @NotNull
    private UUID performedBy;

    @NotNull
    private UUID recordedBy;

    @NotNull
    private OffsetDateTime performedAt;

    @CreationTimestamp
    private OffsetDateTime createdAt;
}
