package com.monadent.domain.exception;

public enum ErrorCode {
    INVALID_CREDENTIALS("Autentificare eșuată", "Parola sau adresa de e-mail este incorectă"),
    AUTHENTICATION_REQUIRED("Autentificare eșuată", "Autentificarea este necesară"),
    ACCESS_DENIED("Acces interzis", "Nu ai permisiunea de a efectua această acțiune"),
    IP_ADDRESS_NOT_ALLOWED("Adresă IP nepermisă", "Această adresă IP nu este înregistrată pentru acces la API"),
    INVALID_IP_ADDRESS("Adresă IP invalidă", "Introdu o adresă IPv4, un wildcard sau un interval CIDR valid"),
    IP_ADDRESS_ALREADY_EXISTS("Adresa IP există deja", "Această adresă IPv4 este deja înregistrată"),
    IP_ADDRESS_NOT_FOUND("Nu a fost găsit", "Înregistrarea adresei IP nu a fost găsită"),
    LAST_IP_ADDRESS("Ultima adresă IP", "Adaugă o altă adresă IP înainte de a o elimina pe ultima înregistrată"),
    CURRENT_PASSWORD_INCORRECT("Autentificare eșuată", "Parola curentă este incorectă"),
    USER_NOT_FOUND("Nu a fost găsit", "Utilizatorul nu a fost găsit"),
    PATIENT_NOT_FOUND("Nu a fost găsit", "Pacientul nu a fost găsit"),
    BRANCH_NOT_FOUND("Nu a fost găsit", "Filiala nu a fost găsită"),
    APPOINTMENT_NOT_FOUND("Nu a fost găsit", "Programarea nu a fost găsită"),
    DOCTOR_NOT_FOUND("Nu a fost găsit", "Medicul nu a fost găsit"),
    ASSIGNED_USER_NOT_FOUND("Nu a fost găsit", "Utilizatorul atribuit nu a fost găsit"),
    PATIENT_TOOTH_NOT_FOUND("Nu a fost găsit", "Dinte al pacientului nu a fost găsit"),
    VISIT_NOT_FOUND("Nu a fost găsită", "Vizita clinică nu a fost găsită"),
    INVALID_BRANCH_UPDATE("Actualizare invalidă a filialei", "Trebuie furnizat cel puțin numele sau adresa"),
    BRANCH_IN_USE("Filiala este în uz", "Filiala nu poate fi ștearsă cât timp are programări sau vizite"),
    DATE_OF_BIRTH_IN_FUTURE("Dată de naștere invalidă", "Data nașterii nu poate fi în viitor"),
    USER_ALREADY_EXISTS("Utilizatorul există deja", "Există deja un utilizator cu această adresă de e-mail"),
    USER_PHONE_ALREADY_EXISTS("Numărul de telefon există deja", "Există deja un utilizator cu acest număr de telefon"),
    DUPLICATE_VALUE("Valoare duplicată", "Această valoare este deja utilizată"),
    BRANCH_ASSIGNMENT_REQUIRED("Filială invalidă", "Trebuie atribuită cel puțin o filială"),
    SPECIFIED_BRANCH_NOT_FOUND("Filială invalidă", "Filiala specificată nu există"),
    ASSIGNED_USER_BRANCH_MISMATCH("Utilizator invalid", "Utilizatorul atribuit trebuie să aparțină filialei programării"),
    DUPLICATE_PATIENT_TOOTH("Dinte duplicat pentru pacient", "Există deja un dinte de acest tip în această poziție"),
    INVALID_TOOTH_NUMBER("Dinte invalid", "Numărul dintelui nu este valid pentru tipul specificat"),
    INVALID_TOOTH_FINDINGS("Constatări dentare invalide", "Această combinație de constatări dentare nu este validă clinic"),
    VALIDATION_FAILED("Validare eșuată", "Validare eșuată"),
    INVALID_REQUEST("Solicitare invalidă", "Corpul solicitării lipsește sau are un format invalid"),
    METHOD_NOT_ALLOWED("Metodă nepermisă", "Metoda HTTP nu este acceptată"),
    INTERNAL_SERVER_ERROR("Eroare internă a serverului", "A apărut o eroare neașteptată");

    private final String errorType;
    private final String message;

    ErrorCode(String errorType, String message) {
        this.errorType = errorType;
        this.message = message;
    }

    public String getErrorType() {
        return errorType;
    }

    public String getMessage() {
        return message;
    }
}
