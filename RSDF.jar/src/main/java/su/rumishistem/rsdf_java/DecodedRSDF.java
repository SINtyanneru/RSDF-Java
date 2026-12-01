package su.rumishistem.rsdf_java;

import java.lang.reflect.Field;
import java.lang.reflect.RecordComponent;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class DecodedRSDF {
	private boolean root_is_dict = false;
	private List<Object> root_array = null;
	private LinkedHashMap<String, Object> root_dict = null;

	protected DecodedRSDF(Object input) {
		if (input instanceof Map<?,?>) {
			root_is_dict = true;
			root_dict = (LinkedHashMap<String, Object>) input;
		} else {
			root_array = (List<Object>) input;
		}
	}

	public boolean is_dict() {
		return root_is_dict;
	}

	public List<Object> get_array() {
		return root_array;
	}

	public LinkedHashMap<String, Object> get_dict() {
		return root_dict;
	}

	public <T> T cast(Class<T> c) throws ReflectiveOperationException{
		//recordは引数なしコンストラクタを持たないので正規コンストラクタで生成する
		if (c.isRecord()) {
			return cast_record(c);
		}

		T instance = c.getDeclaredConstructor().newInstance();

		for (Field f:c.getDeclaredFields()) {
			f.setAccessible(true);
			String name = f.getName();
			boolean allow_null = f.isAnnotationPresent(Nullable.class);
			boolean is_custom_name = f.isAnnotationPresent(CustomFieldName.class);

			//カスタム名指定があるか？
			if (is_custom_name) {
				name = f.getAnnotation(CustomFieldName.class).value();
			}

			Object value = root_dict.get(name);
			if (value == null) {
				if (allow_null == false) {
					throw new RSDFNullCastException(name);
				}
				continue;
			}

			//セットする部分
			f.set(instance, value);
		}

		return instance;
	}

	private <T> T cast_record(Class<T> c) throws ReflectiveOperationException{
		RecordComponent[] components = c.getRecordComponents();
		Class<?>[] param_types = new Class<?>[components.length];
		Object[] args = new Object[components.length];

		for (int i = 0; i < components.length; i++) {
			RecordComponent rc = components[i];
			param_types[i] = rc.getType();

			//recordコンポーネントのアノテーションはフィールドに伝播する
			Field f = c.getDeclaredField(rc.getName());
			String name = rc.getName();
			boolean allow_null = f.isAnnotationPresent(Nullable.class);
			if (f.isAnnotationPresent(CustomFieldName.class)) {
				name = f.getAnnotation(CustomFieldName.class).value();
			}

			Object value = root_dict.get(name);
			if (value == null) {
				if (allow_null == false) {
					throw new RSDFNullCastException(name);
				}
				args[i] = null;
				continue;
			}

			args[i] = convert_number(value, rc.getType());
		}

		return c.getDeclaredConstructor(param_types).newInstance(args);
	}

	//デコード結果の数値を求める型に合わせる（i32はInteger、i64はLongで返るため）
	private static Object convert_number(Object value, Class<?> type){
		if (value instanceof Number number) {
			if (type == byte.class || type == Byte.class) {
				return number.byteValue();
			}
			if (type == short.class || type == Short.class) {
				return number.shortValue();
			}
			if (type == int.class || type == Integer.class) {
				return number.intValue();
			}
			if (type == long.class || type == Long.class) {
				return number.longValue();
			}
			if (type == float.class || type == Float.class) {
				return number.floatValue();
			}
			if (type == double.class || type == Double.class) {
				return number.doubleValue();
			}
		}
		return value;
	}
}
