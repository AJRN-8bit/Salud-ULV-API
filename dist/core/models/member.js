"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemberInfo = exports.Member = void 0;
const user_ts_1 = require("./user.js");
class Member extends user_ts_1.User {
    dateOfBirth;
    age;
    gender;
    constructor(userUUID, userCode, firstname, surname, lastname, email, roles, createdDate, dateOfBirth, age, gender) {
        super(userUUID, userCode, firstname, surname, lastname, email, createdDate);
        this.dateOfBirth = dateOfBirth;
        this.age = age;
        this.gender = gender;
    }
}
exports.Member = Member;
class MemberInfo {
    userUUID;
    dateOfBirth;
    age;
    gender;
    constructor(userUUID, dateOfBirth, age, gender) {
        this.userUUID = userUUID;
        this.dateOfBirth = dateOfBirth;
        this.age = age;
        this.gender = gender;
    }
}
exports.MemberInfo = MemberInfo;
//# sourceMappingURL=member.js.map