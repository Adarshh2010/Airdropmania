"use strict";

Object.defineProperty(exports, "__esModule", { value: true });
exports.toBigIntLE = toBigIntLE;
exports.toBigIntBE = toBigIntBE;
exports.toBufferLE = toBufferLE;
exports.toBufferBE = toBufferBE;

const { Buffer } = require("buffer");

function assertBufferLike(buf) {
  if (!Buffer.isBuffer(buf) && !(buf instanceof Uint8Array)) {
    throw new TypeError("Expected a Buffer or Uint8Array.");
  }
}

function assertWidth(width) {
  if (!Number.isSafeInteger(width) || width < 0) {
    throw new RangeError("Width must be a non-negative safe integer.");
  }
}

function toBigIntLE(buf) {
  assertBufferLike(buf);
  const reversed = Buffer.from(buf);
  reversed.reverse();
  const hex = reversed.toString("hex");
  return hex.length === 0 ? 0n : BigInt(`0x${hex}`);
}

function toBigIntBE(buf) {
  assertBufferLike(buf);
  const hex = Buffer.from(buf).toString("hex");
  return hex.length === 0 ? 0n : BigInt(`0x${hex}`);
}

function toBufferLE(num, width) {
  assertWidth(width);
  const buffer = toBufferBE(num, width);
  buffer.reverse();
  return buffer;
}

function toBufferBE(num, width) {
  assertWidth(width);
  if (width === 0) {
    return Buffer.alloc(0);
  }

  const value = BigInt(num);
  if (value < 0n) {
    throw new RangeError("Only unsigned BigInt values are supported.");
  }

  const hex = value.toString(16).padStart(width * 2, "0");
  return Buffer.from(hex.slice(-width * 2), "hex");
}
