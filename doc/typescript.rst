RSDF TypeScript版の使い方
==========================

``RSDF.ts/`` にあるTypeScript用実装の使い方です。仕様はJavaScript版と同じで、 ``RsdfValue`` 型が付いています。

導入
----

``rsdf.ts`` を読み込んで、 ``encode`` と ``decode`` を使います。

.. code-block:: typescript

	import { encode, decode } from "./RSDF.ts/rsdf.ts";
	import type { RsdfValue, RsdfDict } from "./RSDF.ts/rsdf.ts";

型チェックは同梱の ``tsconfig.json`` で行えます。

.. code-block:: shell

	tsc -p RSDF.ts/tsconfig.json

型
--

RSDFで扱える値は ``RsdfValue`` 型で表されます。

.. code-block:: typescript

	export type RsdfDict = { [key: string]: RsdfValue };
	export type RsdfValue = string | boolean | number | bigint | Uint8Array | null | RsdfValue[] | RsdfDict | Map<string, RsdfValue>;

エンコード
----------

``encode(RsdfValue)`` は ``Uint8Array`` を返します。ルートに入れられるのは辞書か配列のみです。

.. code-block:: typescript

	const data: Uint8Array = encode({
		name: "るみ",
		count: 42,
		big: 5000000000n,
		flag: true,
		none: null,
		bin: new Uint8Array([0x00, 0x01, 0xFF]),
		list: ["a", 1, 2n],
	});

値とRSDFの型の対応はJavaScript版と同じです。 ``number`` はi32に収まる整数ならi32、それ以外の安全な整数はi64として書かれ、 ``bigint`` は常にi64です。整数ではない ``number`` や、i64に収まらない値は例外になります。

デコード
--------

``decode(Uint8Array)`` は ``RsdfValue`` を返します。ルートが辞書なら ``RsdfDict`` 、配列なら ``RsdfValue[]`` です。

.. code-block:: typescript

	const value = decode(data);
	if (value !== null && typeof value === "object" && (value instanceof Uint8Array) === false && Array.isArray(value) === false && (value instanceof Map) === false) {
		const dict = value as RsdfDict;
		console.log(dict["name"]);
	}

デコードされた値の型はJavaScript版と同じで、i64は ``bigint`` 、バイナリは ``Uint8Array`` になります。

注意点
------

- 辞書のキーの順序は、エンコードした順序のまま書かれます。ただしプレーンオブジェクトでは、数字だけのキーはJavaScriptの仕様で先頭に並び替えられます。順序を厳密に保ちたい場合は ``Map`` を使ってください。
- 配列の中の ``null`` もNullとして書けます(Java版デコーダーでも読めます)。
