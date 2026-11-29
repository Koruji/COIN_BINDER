import { clamp, formatAmount, parseAmount } from "../amount";

describe("Amount", () => {
    test.each([
        [104061, "1040,61"],
        [10000, "100,00"],
        [25480, "254,80"],
        [5, "0,05"],
        [0, "0,00"],
        [-550, "-5,50"]
    ])
    ("convert %i to %s", (input, expected) => {
        const result = formatAmount(input);
        expect(result).toEqual(expected);
    });
});

describe("parseAmount", () => {
    test.each([
        ["89", 8900],
        ["89€", 8900],
        ["89,5", 8950],
        ["89.05", 8905],
        ["1,15", 115],
        [" 13,49 € ", 1349],
    ])("reads %j as %i amount", (input, amount) => {
        expect(parseAmount(input)).toEqual({ amount, error: null });
    });

    test.each([
        ["", "Le montant saisi doit être supérieur à 0."],
        ["0,00", "Le montant saisi doit être supérieur à 0."],
        ["-5", "Le montant saisi doit être supérieur à 0."],
        ["89,999", "Le montant ne doit pas avoir plus de 2 chiffres après la virgule."],
        ["abc", "Le montant saisi n'est pas valide."],
    ])("rejects %j", (input, error) => {
        expect(parseAmount(input)).toEqual({ amount: null, error });
    });
});

describe("clamp", () => {
    test.each([
        [0.5, 0, 1, 0.5],
        [-0.2, 0, 1, 0],
        [1.7, 0, 1, 1],
        [0, 0, 1, 0],
        [1, 0, 1, 1],
        [0.5, 0.85, 1.4, 0.85],
        [2, 0.85, 1.4, 1.4],
    ])("clamp(%d, %d, %d) gives %d", (value, min, max, expected) => {
        expect(clamp(value, min, max)).toBe(expected);
    });
});
