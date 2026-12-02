package com.monadent.domain.service;

import com.monadent.domain.enums.ToothFinding;
import com.monadent.domain.enums.ToothType;
import com.monadent.domain.exception.BaseException;
import com.monadent.domain.exception.ErrorCode;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.List;

/** Domain validation and normalization rules for a patient's current odontogram. */
public final class ToothClinicalRules {
    private ToothClinicalRules() {}

    public static List<ToothFinding> normalizeFindings(List<ToothFinding> rawFindings) {
        var findings = rawFindings == null || rawFindings.isEmpty()
                ? new ArrayList<>(List.of(ToothFinding.NOT_ASSESSED))
                : new ArrayList<>(rawFindings.stream().distinct().toList());
        boolean absent = findings.contains(ToothFinding.MISSING);
        boolean hasNaturalToothDisease = findings.stream().anyMatch(finding -> switch (finding) {
            case CARIES, PULPITIS, PERIODONTITIS, PERIODONTAL_DISEASE, ROOT_PROBLEM -> true;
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

    public static void validateMobility(List<ToothFinding> findings, Integer grade) {
        if (grade != null && (grade < 1 || grade > 3 || findings.contains(ToothFinding.MISSING))) {
            throw invalidFindings();
        }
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
