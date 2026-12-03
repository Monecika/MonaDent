package com.monadent.domain.models.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "treatment_plan_items")
@Data
@NoArgsConstructor
public class TreatmentPlanItem {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotNull
    private UUID patientId;

    @NotNull
    private UUID sourceVisitId;

    private UUID diagnosisId;

    private UUID patientToothId;

    private Integer toothNumber;

    @NotNull
    @Column(nullable = false)
    private String name;

    private String category;

    @Column(columnDefinition = "text")
    private String affectedArea;

    @NotNull
    @Column(nullable = false)
    private String priority = "NORMAL";

    @NotNull
    @Column(nullable = false)
    private String status = "PROPOSED";

    private OffsetDateTime plannedFor;

    @Column(columnDefinition = "text")
    private String notes;

    @NotNull
    private UUID createdBy;

    @NotNull
    private UUID updatedBy;

    @CreationTimestamp
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    private OffsetDateTime updatedAt;
}
