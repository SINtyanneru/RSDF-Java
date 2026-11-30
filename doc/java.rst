RSDF Java版の使い方
====================

``RSDF.jar/`` にあるJava用実装の使い方です。

導入
----

Mavenプロジェクトです。``RSDF.jar/`` の中でビルドするとjarができます。

.. code-block:: shell

	mvn package
	#target/rsdf-java-2.2.jar ができる

他のMavenプロジェクトから使う場合は、座標 ``su.rumishistem:rsdf-java:2.2`` で依存に追加してください。

エンコード
----------

``RSDFEncoder.encode(Object)`` に辞書( ``Map<String, ?>`` )か配列( ``Object[]`` )を渡すと、RSDF形式の ``byte[]`` が返ります。ルートに入れられるのは辞書か配列のみです。

.. code-block:: java

	import su.rumishistem.rsdf_java.RSDFEncoder;
	import java.util.LinkedHashMap;

	LinkedHashMap<String, Object> dict = new LinkedHashMap<>();
	dict.put("name", "るみ");
	dict.put("count", 42);
	dict.put("big", 5000000000L);
	dict.put("flag", true);
	dict.put("none", null);
	dict.put("list", new Object[]{"a", 1, 2L});

	byte[] data = RSDFEncoder.encode(dict);

値として入れられる型は、 ``String`` 、 ``Boolean`` 、 ``Integer`` (i32として書かれます)、 ``Long`` (i64として書かれます)、 ``byte[]`` 、 ``Map`` 、 ``Object[]`` 、 ``List`` 、 ``null`` (辞書の値のみ)です。それ以外の型を入れると例外になります。

デコード
--------

``RSDFDecoder.decode(byte[])`` は ``DecodedRSDF`` を返します。

.. code-block:: java

	import su.rumishistem.rsdf_java.RSDFDecoder;
	import su.rumishistem.rsdf_java.DecodedRSDF;
	import java.util.LinkedHashMap;
	import java.util.List;

	DecodedRSDF decoded = RSDFDecoder.decode(data);
	if (decoded.is_dict()) {
		LinkedHashMap<String, Object> dict = decoded.get_dict();
		String name = (String) dict.get("name");
	} else {
		List<Object> array = decoded.get_array();
	}

デコードされた値の型は次のとおりです。

.. list-table::
   :header-rows: 1

   * - RSDFの型
     - Javaの型
   * - 文字列
     - ``String``
   * - Bool
     - ``Boolean``
   * - i8 / i16 / i32
     - ``Integer`` (i8とi16は符号なしとして読みます)
   * - i64
     - ``Long``
   * - バイナリ
     - ``byte[]``
   * - 辞書
     - ``LinkedHashMap<String, Object>``
   * - 配列
     - ``List<Object>``
   * - Null
     - ``null``

クラスへのキャスト
------------------

辞書をルートにしたデータは、 ``DecodedRSDF.cast(Class)`` で任意のクラスのインスタンスに詰められます。フィールド名がそのままキー名になります。

.. code-block:: java

	import su.rumishistem.rsdf_java.CustomFieldName;
	import su.rumishistem.rsdf_java.Nullable;

	public class User {
		public String name;
		public int count;

		//キー名がフィールド名と違う場合
		@CustomFieldName("USER_ID")
		public long id;

		//Nullが入ってもよい場合(無い場合は例外になる)
		@Nullable
		public String option;
	}

	User user = decoded.cast(User.class);

``@Nullable`` が付いていないフィールドに対応するキーが無い、またはNullが入っていると、 ``RSDFNullCastException`` が投げられます。
