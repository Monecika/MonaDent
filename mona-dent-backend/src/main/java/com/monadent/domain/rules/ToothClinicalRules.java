package com.monadent.domain.rules;

import com.monadent.domain.enums.ToothFinding;
import com.monadent.domain.enums.ToothCondition;
import com.monadent.domain.enums.ToothRestoration;
import com.monadent.domain.enums.ToothType;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** Domain validation and normalization rules for a patient's current odontogram. */
public final class ToothClinicalRules {
    private ToothClinicalRules() {}

    public static List<ToothFinding> normalizeFindings(List<ToothFinding> rawFindings) {
        var findings = rawFindings == null || rawFindings.isEmpty()
                ? new ArrayList<>(List.of(ToothFinding.NOT_ASSESSED))
                : new ArrayList<>(rawFindings.stream().distinct().toList());
        boolean absent = findings.contains(ToothFinding.MISSING);
        boolean hasNaturalToothDisease = findings.stream().anyMatch(finding -> switch (finding) {
            case CARIES, PULPITIS, PERIODONTITIS, PERIODONTAL_DISEASE, ROOT_PROBLEM, TRAUMA -> true;
            default -> false;
        });
        boolean invalidCombination = (findings.contains(ToothFinding.NOT_ASSESSED) && findings.size() > 1)
                || (absent && findings.size() > 1)
                || (findings.contains(ToothFinding.HEALTHY) && hasNaturalToothDisease)
                || (findings.contains(ToothFinding.IMPLANT)
                        && (hasNaturalToothDisease || findings.contains(ToothFinding.FILLING)
                                || findings.contains(ToothFinding.CROWN)));
        if (invalidCombination) {
            throw invalidFindings();
        }
        findings.sort(ToothFinding::compareTo);
        return findings;
    }

    public static List<ToothCondition> normalizeConditions(List<ToothCondition> rawConditions) {
        var conditions = rawConditions == null || rawConditions.isEmpty()
                ? new ArrayList<>(List.of(ToothCondition.NOT_ASSESSED))
                : new ArrayList<>(rawConditions.stream().filter(Objects::nonNull).distinct().toList());
        boolean absent = conditions.contains(ToothCondition.MISSING);
        boolean hasDisease = conditions.stream().anyMatch(ToothClinicalRules::isDisease);
        if ((conditions.contains(ToothCondition.NOT_ASSESSED) && conditions.size() > 1)
                || (absent && conditions.size() > 1)
                || (conditions.contains(ToothCondition.HEALTHY) && hasDisease)) {
            throw invalidFindings();
        }
        conditions.sort(ToothCondition::compareTo);
        return conditions;
    }

    public static List<ToothRestoration> normalizeRestorations(List<ToothRestoration> rawRestorations) {
        return rawRestorations == null
                ? List.of()
                : rawRestorations.stream().filter(Objects::nonNull).distinct().sorted().toList();
    }

    public static List<ToothCondition> conditionsFromFindings(List<ToothFinding> findings) {
        var conditions = findings == null ? List.<ToothFinding>of() : findings;
        var result = conditions.stream()
                .filter(finding -> finding != ToothFinding.FILLING
                        && finding != ToothFinding.CROWN
                        && finding != ToothFinding.IMPLANT)
                .map(finding -> ToothCondition.valueOf(finding.name()))
                .toList();
        return normalizeConditions(result);
    }

    public static List<ToothRestoration> restorationsFromFindings(List<ToothFinding> findings) {
        if (findings == null) return List.of();
        return findings.stream()
                .filter(finding -> finding == ToothFinding.FILLING
                        || finding == ToothFinding.CROWN
                        || finding == ToothFinding.IMPLANT)
                .map(finding -> ToothRestoration.valueOf(finding.name()))
                .distinct()
                .sorted()
                .toList();
    }

    public static List<ToothFinding> toLegacyFindings(
            List<ToothCondition> conditions,
            List<ToothRestoration> restorations) {
        var findings = new ArrayList<ToothFinding>();
        normalizeConditions(conditions).forEach(condition -> findings.add(ToothFinding.valueOf(condition.name())));
        normalizeRestorations(restorations).forEach(restoration -> findings.add(ToothFinding.valueOf(restoration.name())));
        findings.sort(ToothFinding::compareTo);
        return findings;
    }

    public static void validateMobility(List<ToothFinding> findings, Integer grade) {
        if (grade != null && (grade < 1 || grade > 3 || findings.contains(ToothFinding.MISSING))) {
            throw invalidFindings();
        }
    }

    public static void validateMobilityForConditions(List<ToothCondition> conditions, Integer grade) {
        if (grade != null && (grade < 1 || grade > 3 || conditions.contains(ToothCondition.MISSING))) {
            throw invalidFindings();
        }
    }

    private static boolean isDisease(ToothCondition condition) {
        return switch (condition) {
            case CARIES, PULPITIS, PERIODONTITIS, PERIODONTAL_DISEASE, ROOT_PROBLEM, TRAUMA -> true;
            default -> false;
        };
    }

    public static void validateToothNumber(int toothNumber, ToothType toothType) {
        int quadrant = toothNumber / 10;
        int position = toothNumber % 10;
        boolean validPrimary = quadrant >= 5 && quadrant <= 8 && position >= 1 && position <= 5;
        boolean validPermanent = quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8;
        if (toothType == null
                || (toothType == ToothType.PRIMARY && !validPrimary)
                || (toothType == ToothType.PERMANENT && !validPermanent)) {
            throw new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.INVALID_TOOTH_NUMBER);
        }
    }

    public static boolean samePosition(int firstToothNumber, int secondToothNumber) {
        int firstQuadrant = permanentQuadrant(firstToothNumber / 10);
        int secondQuadrant = permanentQuadrant(secondToothNumber / 10);
        return firstQuadrant == secondQuadrant && firstToothNumber % 10 == secondToothNumber % 10;
    }

    private static int permanentQuadrant(int quadrant) {
        return quadrant >= 5 ? quadrant - 4 : quadrant;
    }

    private static BaseException invalidFindings() {
        return new BaseException(HttpStatus.BAD_REQUEST.value(), ErrorCode.INVALID_TOOTH_FINDINGS);
    }
}
