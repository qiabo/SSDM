# Security Specification

## 1. Data Invariants
1. **Students**: Every student record must have a unique identifier, non-empty name (<=150 chars), valid className (<=50 chars), studyYear (<=50 chars), and createdAt timestamp string.
2. **Penalty Types**: Must have a valid ID, nameBm, nameEn, severity in `['low', 'medium', 'high']`.
3. **Penalty Records**: Must contain a valid studentId, non-empty studentName, date format `YYYY-MM-DD`, items list with size between 1 and 50 items, totalCount >= 1.
4. **Disciplinary Actions**: Must link to a studentId, have valid actionType titles, officerName, status in `['pending', 'resolved', 'monitoring']`.
5. **No Blind Writes**: String lengths must be bounded to avoid wallet denial and database flooding.
6. **Multi-User Sync**: Any staff member, prefect, or authorized user with app access can view, create, update, and manage records in real time.

## 2. The Dirty Dozen Payloads (Rejection Targets)
1. **Payload 1 (Student ID Injection)**: Student ID containing invalid regex or oversized characters (`std-../../malicious`).
2. **Payload 2 (Student Name Overflow)**: Student name with 10,000 characters payload.
3. **Payload 3 (Student Missing Required Fields)**: Student payload without `className` or `studyYear`.
4. **Payload 4 (Penalty Type Invalid Severity)**: Penalty type with `severity: 'super_extreme_invalid'`.
5. **Payload 5 (Penalty Type Negative Demerit)**: Negative demerit value or non-numeric demeritPoints.
6. **Payload 6 (Penalty Record Empty Items)**: Record with `items: []` or `totalCount: 0`.
7. **Payload 7 (Penalty Record Unbounded Items)**: Record with 5,000 items flooding payload.
8. **Payload 8 (Penalty Record Invalid Date)**: Record date string with invalid format or 500 characters.
9. **Payload 9 (Disciplinary Action Invalid Status)**: Status not in `['pending', 'resolved', 'monitoring']`.
10. **Payload 10 (Disciplinary Action Overflow Notes)**: Action notes string exceeding 50,000 characters.
11. **Payload 11 (Unmapped Shadow Field Injection)**: Injecting arbitrary `__admin_override__: true` or unexpected fields.
12. **Payload 12 (Direct Root Collection Write)**: Arbitrary collection write to non-whitelisted paths (e.g. `/system_configs/override`).
