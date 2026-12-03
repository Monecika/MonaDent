package com.monadent.domain.models.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "visit_tooth_assessments", uniqueConstraints =
        @UniqueConstraint(name = "uk_visit_tooth_assessment", columnNames = {"visit_id", "tooth_number"}))
@Data
@NoArgsConstructor
public class VisitToothAssessment {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotNull
    @Column(name = "visit_id", nullable = false)
    private UUID visitId;

    @NotNull
    @Column(name = "patient_tooth_id", nullable = false)
    private UUID patientToothId;

    @NotNull
    @Column(name = "tooth_number", nullable = false)
    private Integer toothNumber;

    @NotNull
    @Column(nullable = false)
    private String result = "NO_NEW_FINDING";

    @Column(columnDefinition = "text")
    private String notes;

    @NotNull
    @Column(name = "assessed_by", nullable = false)
    private UUID assessedBy;

    @NotNull
    @Column(name = "recorded_by", nullable = false)
    private UUID recordedBy;

    @NotNull
    @Column(name = "assessed_at", nullable = false)
    private OffsetDateTime assessedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
