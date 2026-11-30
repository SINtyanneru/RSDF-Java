RSDF JavaScript版の使い方
==========================

``RSDF.js/`` にあるJavaScript用実装の使い方です。ES Modules形式で、依存ライブラリはありません。ブラウザでもNode.jsでもBunでも動きます。

導入
----

``rsdf.js`` を読み込んで、 ``encode`` と ``decode`` を使います。

.. code-block:: javascript

	import { encode, decode } from "./RSDF.js/rsdf.js";

エンコード
----------

``encode(値)`` に辞書(プレーンオブジェクトか ``Map`` )か配列を渡すと、RSDF形式の ``Uint8Array`` が返ります。ルートに入れられるのは辞書か配列のみです。

.. code-block:: javascript

	const data = encode({
		name: "るみ",
		count: 42,
		big: 5000000000n,
		flag: true,
		none: null,
		bin: new Uint8Array([0x00, 0x01, 0xFF]),
		list: ["a", 1, 2n],
	});

値として入れられる型と、書かれるRSDFの型の対応は次のとおりです。

.. list-table::
   :header-rows: 1

   * - JavaScriptの値
     - RSDFの型
   * - ``string``
     - 文字列
   * - ``boolean``
     - Bool
   * - ``number`` (i32に収まる整数)
     - i32
   * - ``number`` (それ以外の安全な整数)
     - i64
   * - ``bigint``
     - i64
   * - ``Uint8Array``
     - バイナリ
   * - ``Array``
     - 配列
   * - プレーンオブジェクト / ``Map``
     - 辞書
   * - ``null``
     - Null

整数ではない ``number`` や、i64に収まらない値は例外になります。

デコード
--------

``decode(Uint8Array)`` は、ルートが辞書ならプレーンオブジェクト、配列なら ``Array`` を返します。

.. code-block:: javascript

	const value = decode(data);
	console.log(value.name);

デコードされた値の型は次のとおりです。

.. list-table::
   :header-rows: 1

   * - RSDFの型
     - JavaScriptの値
   * - 文字列
     - ``string``
   * - Bool
     - ``boolean``
   * - i8 / i16 / i32
     - ``number`` (i8とi16は符号なしとして読みます)
   * - i64
     - ``bigint``
   * - バイナリ
     - ``Uint8Array``
   * - 辞書
     - プレーンオブジェクト
   * - 配列
     - ``Array``
   * - Null
     - ``null``

注意点
------

- 辞書のキーの順序は、エンコードした順序のまま書かれます。ただしプレーンオブジェクトでは、数字だけのキーはJavaScriptの仕様で先頭に並び替えられます。順序を厳密に保ちたい場合は ``Map`` を使ってください。
- 配列の中の ``null`` もNullとして書けます(Java版デコーダーでも読めます)。
