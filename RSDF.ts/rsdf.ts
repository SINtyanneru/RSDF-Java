//RSDFのTypeScript用実装(Java版RSDFEncoder/RSDFDecoderと同一の形式)
//形式: マジック"RSDF\0" + ルート要素(辞書0x00か配列0x01)
//数値はJava版に合わせて、i32に収まるnumberは0x06(i32)、それ以外の整数とbigintは0x07(i64)で書く

export type RsdfDict = { [key: string]: RsdfValue };
export type RsdfValue = string | boolean | number | bigint | Uint8Array | null | RsdfValue[] | RsdfDict | Map<string, RsdfValue>;

const MAGIC_NUMBER = new Uint8Array([0x52, 0x53, 0x44, 0x46, 0x00]);

const TYPE_DICT = 0x00;
const TYPE_ARRAY = 0x01;
const TYPE_STRING = 0x02;
const TYPE_BOOL = 0x03;
const TYPE_I8 = 0x04;
const TYPE_I16 = 0x05;
const TYPE_I32 = 0x06;
const TYPE_I64 = 0x07;
const TYPE_BINARY = 0x10;
const TYPE_NULL = 0xFF;

const I32_MIN = -2147483648;
const I32_MAX = 2147483647;
const I64_MIN = -(2n ** 63n);
const I64_MAX = (2n ** 63n) - 1n;

//バイト列を少しずつ貯めて、最後に1つのUint8Arrayにする
class ByteWriter {
	private chunk_list: Uint8Array[] = [];
	private length = 0;

	write_byte(value: number): void {
		this.write_bytes(new Uint8Array([value & 0xFF]));
	}

	write_bytes(bytes: Uint8Array): void {
		this.chunk_list.push(bytes);
		this.length += bytes.length;
	}

	write_i32(value: number): void {
		const bytes = new Uint8Array(4);
		new DataView(bytes.buffer).setInt32(0, value, false);
		this.write_bytes(bytes);
	}

	write_i64(value: bigint): void {
		const bytes = new Uint8Array(8);
		new DataView(bytes.buffer).setBigInt64(0, value, false);
		this.write_bytes(bytes);
	}

	to_byte_array(): Uint8Array {
		const result = new Uint8Array(this.length);
		let offset = 0;
		for (const chunk of this.chunk_list) {
			result.set(chunk, offset);
			offset += chunk.length;
		}
		return result;
	}
}

//バイト列を前から読む
class ByteReader {
	private bytes: Uint8Array;
	private view: DataView;
	private offset = 0;

	constructor(bytes: Uint8Array) {
		this.bytes = bytes;
		this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	}

	read_byte(): number {
		if (this.offset + 1 > this.bytes.length) {
			throw new Error("RSDFのデータが不足しています");
		}
		const value = this.bytes[this.offset];
		this.offset += 1;
		return value;
	}

	read_bytes(length: number): Uint8Array {
		if (this.offset + length > this.bytes.length) {
			throw new Error("RSDFのデータが不足しています");
		}
		const value = this.bytes.slice(this.offset, this.offset + length);
		this.offset += length;
		return value;
	}

	read_i32(): number {
		if (this.offset + 4 > this.bytes.length) {
			throw new Error("RSDFのデータが不足しています");
		}
		const value = this.view.getInt32(this.offset, false);
		this.offset += 4;
		return value;
	}

	read_i64(): bigint {
		if (this.offset + 8 > this.bytes.length) {
			throw new Error("RSDFのデータが不足しています");
		}
		const value = this.view.getBigInt64(this.offset, false);
		this.offset += 8;
		return value;
	}
}

function is_dict(value: unknown): value is RsdfDict | Map<string, RsdfValue> {
	if (value instanceof Map) {
		return true;
	}
	return value !== null && typeof value === "object" && (value instanceof Uint8Array) === false && Array.isArray(value) === false;
}

function dict_entry_list(dict: RsdfDict | Map<string, RsdfValue>): [string, RsdfValue][] {
	if (dict instanceof Map) {
		return Array.from(dict.entries());
	}
	return Object.entries(dict);
}

export function encode(input: RsdfValue): Uint8Array {
	const writer = new ByteWriter();
	writer.write_bytes(MAGIC_NUMBER);

	if (input === null || input === undefined) {
		throw new Error("Nullは殺すぞ");
	}

	if (Array.isArray(input)) {
		encode_array(writer, input);
	} else if (is_dict(input)) {
		encode_dict(writer, input);
	} else {
		throw new Error("ルートに入れれる型は配列か辞書のみです。");
	}

	return writer.to_byte_array();
}

function encode_array(writer: ByteWriter, array: RsdfValue[]): void {
	writer.write_byte(TYPE_ARRAY);
	writer.write_i32(array.length);

	for (const value of array) {
		encode_value(writer, value);
	}
}

function encode_dict(writer: ByteWriter, dict: RsdfDict | Map<string, RsdfValue>): void {
	const entry_list = dict_entry_list(dict);
	writer.write_byte(TYPE_DICT);
	writer.write_i32(entry_list.length);

	const encoder = new TextEncoder();
	for (const [key, value] of entry_list) {
		const key_byte = encoder.encode(String(key));
		writer.write_i32(key_byte.length);
		writer.write_bytes(key_byte);
		encode_value(writer, value);
	}
}

function encode_value(writer: ByteWriter, value: RsdfValue): void {
	if (value === null || value === undefined) {
		writer.write_byte(TYPE_NULL);
		return;
	}

	if (typeof value === "string") {
		//文字列
		const str_byte = new TextEncoder().encode(value);
		writer.write_byte(TYPE_STRING);
		writer.write_i32(str_byte.length);
		writer.write_bytes(str_byte);
		return;
	}

	if (typeof value === "boolean") {
		//Bool
		writer.write_byte(TYPE_BOOL);
		writer.write_byte(value ? 0x01 : 0x00);
		return;
	}

	if (typeof value === "number") {
		if (Number.isInteger(value) === false) {
			throw new Error("非対応の型:number(整数ではない)");
		}
		if (value >= I32_MIN && value <= I32_MAX) {
			//32bit数値
			writer.write_byte(TYPE_I32);
			writer.write_i32(value);
			return;
		}
		if (Number.isSafeInteger(value)) {
			//64bit数値
			writer.write_byte(TYPE_I64);
			writer.write_i64(BigInt(value));
			return;
		}
		throw new Error("非対応の型:number(i64に収まらない)");
	}

	if (typeof value === "bigint") {
		//64bit数値
		if (value < I64_MIN || value > I64_MAX) {
			throw new Error("非対応の型:bigint(i64に収まらない)");
		}
		writer.write_byte(TYPE_I64);
		writer.write_i64(value);
		return;
	}

	if (value instanceof Uint8Array) {
		//バイナリ
		writer.write_byte(TYPE_BINARY);
		writer.write_i32(value.length);
		writer.write_bytes(value);
		return;
	}

	if (Array.isArray(value)) {
		encode_array(writer, value);
		return;
	}

	if (is_dict(value)) {
		encode_dict(writer, value);
		return;
	}

	throw new Error("非対応の型:" + typeof value);
}

export function decode(input: Uint8Array): RsdfValue {
	const reader = new ByteReader(input);

	//マジックナンバー
	const magic = reader.read_bytes(5);
	for (let i = 0; i < MAGIC_NUMBER.length; i++) {
		if (magic[i] !== MAGIC_NUMBER[i]) {
			throw new Error("RSDFではないデータが入力されました");
		}
	}

	const type = reader.read_byte();
	if (type === TYPE_DICT) {
		//辞書
		return parse_dict(reader);
	} else if (type === TYPE_ARRAY) {
		//配列
		return parse_array(reader);
	} else {
		throw new Error("ルートには配列か辞書しか入りません。");
	}
}

function parse_array(reader: ByteReader): RsdfValue[] {
	const list: RsdfValue[] = [];
	const length = reader.read_i32();

	for (let i = 0; i < length; i++) {
		list.push(parse_typed_value(reader));
	}

	return list;
}

function parse_dict(reader: ByteReader): RsdfDict {
	const dict: RsdfDict = {};
	const length = reader.read_i32();
	const decoder = new TextDecoder();

	for (let i = 0; i < length; i++) {
		const key_length = reader.read_i32();
		const key = decoder.decode(reader.read_bytes(key_length));
		dict[key] = parse_typed_value(reader);
	}

	return dict;
}

function parse_typed_value(reader: ByteReader): RsdfValue {
	const type = reader.read_byte();

	if (type === TYPE_DICT) {
		return parse_dict(reader);
	} else if (type === TYPE_ARRAY) {
		return parse_array(reader);
	} else if (type === TYPE_NULL) {
		return null;
	} else {
		return parse_value(reader, type);
	}
}

function parse_value(reader: ByteReader, type: number): RsdfValue {
	if (type === TYPE_STRING) {
		//文字列
		const str_byte_length = reader.read_i32();
		const str_byte = reader.read_bytes(str_byte_length);
		return new TextDecoder().decode(str_byte);
	} else if (type === TYPE_BOOL) {
		//Bool
		return reader.read_byte() === 1;
	} else if (type === TYPE_I8) {
		//i8(Java版に合わせて符号なしで読む)
		return reader.read_byte();
	} else if (type === TYPE_I16) {
		//i16(Java版に合わせて符号なしで読む)
		const b = reader.read_bytes(2);
		return ((b[0] & 0xFF) << 8) | (b[1] & 0xFF);
	} else if (type === TYPE_I32) {
		//i32
		return reader.read_i32();
	} else if (type === TYPE_I64) {
		//i64
		return reader.read_i64();
	} else if (type === TYPE_BINARY) {
		//バイナリ
		const binary_length = reader.read_i32();
		return reader.read_bytes(binary_length);
	} else {
		throw new Error("非対応の型");
	}
}
