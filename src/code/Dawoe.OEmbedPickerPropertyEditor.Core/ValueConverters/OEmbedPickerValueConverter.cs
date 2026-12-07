// <copyright file="OEmbedPickerValueConverter.cs" company="Umbraco community">
// Copyright (c) Dave Woestenborghs and contributors. Licensed under the MIT License. See LICENSE in the project root for license information.
// </copyright>

using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using Dawoe.OEmbedPickerPropertyEditor.Core.Configuration;
using Dawoe.OEmbedPickerPropertyEditor.Core.Models;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.PropertyEditors.DeliveryApi;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Extensions;

namespace Dawoe.OEmbedPickerPropertyEditor.Core.ValueConverters
{
    /// <summary>
    /// Represents a the property value converter for the OEmbed picker.
    /// </summary>
    public class OEmbedPickerValueConverter : PropertyValueConverterBase, IDeliveryApiPropertyValueConverter
    {
        private readonly IJsonSerializer jsonSerializer;
        private readonly ILogger<OEmbedPickerValueConverter> logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="OEmbedPickerValueConverter"/> class.
        /// </summary>
        /// <param name="jsonSerializer">The JSON serializer.</param>
        public OEmbedPickerValueConverter(IJsonSerializer jsonSerializer)
            : this(jsonSerializer, NullLogger<OEmbedPickerValueConverter>.Instance)
        {
        }

        /// <summary>
        /// Initializes a new instance of the <see cref="OEmbedPickerValueConverter"/> class.
        /// </summary>
        /// <param name="jsonSerializer">The JSON serializer.</param>
        /// <param name="logger">The logger.</param>
        [ActivatorUtilitiesConstructor]
        public OEmbedPickerValueConverter(IJsonSerializer jsonSerializer, ILogger<OEmbedPickerValueConverter> logger)
        {
            this.jsonSerializer = jsonSerializer;
            this.logger = logger;
        }

        /// <inheritdoc />
        public override bool IsConverter(IPublishedPropertyType propertyType) =>
            propertyType.EditorAlias.InvariantEquals(Constants.DataEditorAlias);

        /// <inheritdoc />
        public override Type GetPropertyValueType(IPublishedPropertyType propertyType) =>
            IsMultipleDataType(propertyType.DataType)
                ? typeof(IEnumerable<OEmbedItem>)
                : typeof(OEmbedItem);

        /// <inheritdoc />
        /// <remarks>
        /// Empty text and an empty list are no value at Source level. Other text may still be unreadable (truncated
        /// JSON, plain text), so Source and Inter return <c>null</c>: Umbraco then converts the value and decides at
        /// Object level, where unreadable data is <c>null</c> or an empty list. The conversion is cached per element.
        /// </remarks>
        public override bool? IsValue(object value, PropertyValueLevel level)
        {
            if (value is null)
            {
                return false;
            }

            if (level == PropertyValueLevel.Object)
            {
                return value is not IEnumerable enumerable || enumerable.GetEnumerator().MoveNext();
            }

            var text = value.ToString();
            if (string.IsNullOrWhiteSpace(text)
                || string.Concat(text.Where(c => !char.IsWhiteSpace(c))).Equals("[]", StringComparison.Ordinal))
            {
                return false;
            }

            return null;
        }

        /// <inheritdoc/>
        public override PropertyCacheLevel GetPropertyCacheLevel(IPublishedPropertyType propertyType) => PropertyCacheLevel.Element;

        /// <inheritdoc />
        public override object ConvertSourceToIntermediate(
            IPublishedElement owner,
            IPublishedPropertyType propertyType,
            object source,
            bool preview) =>
            source?.ToString();

        /// <inheritdoc />
        public override object ConvertIntermediateToObject(
            IPublishedElement owner,
            IPublishedPropertyType propertyType,
            PropertyCacheLevel referenceCacheLevel,
            object inter,
            bool preview) =>
            this.ConvertDataToIntermediate<OEmbedItem>(propertyType, inter);

        /// <inheritdoc />
        public PropertyCacheLevel GetDeliveryApiPropertyCacheLevel(IPublishedPropertyType propertyType) =>
            PropertyCacheLevel.Element;

        /// <inheritdoc/>
        public Type GetDeliveryApiPropertyValueType(IPublishedPropertyType propertyType) =>
            IsMultipleDataType(propertyType.DataType)
                ? typeof(IEnumerable<OEmbedItemApi>)
                : typeof(OEmbedItemApi);

        /// <inheritdoc/>
        public object ConvertIntermediateToDeliveryApiObject(
            IPublishedElement owner,
            IPublishedPropertyType propertyType,
            PropertyCacheLevel referenceCacheLevel,
            object inter,
            bool preview,
            bool expanding) =>
            this.ConvertDataToIntermediate<OEmbedItemApi>(propertyType, inter);

        private static bool IsMultipleDataType(PublishedDataType dataType)
        {
            if (dataType.ConfigurationObject is OEmbedPickerConfiguration config)
            {
                return config.AllowMultiple;
            }

            return false;
        }

        private object FirstOrDefault(IList items) => items.Count == 0 ? null : items[0];

        private object ConvertDataToIntermediate<T>(
            IPublishedPropertyType propertyType,
            object inter)
        where T : OEmbedItemBase
        {
            var isMultiple = IsMultipleDataType(propertyType.DataType);

            var sourceString = inter?.ToString();

            if (string.IsNullOrWhiteSpace(sourceString))
            {
                return isMultiple ? Enumerable.Empty<T>() : null;
            }

            var trimmed = sourceString.TrimStart();

            // Anything that looks like JSON is parsed, so truncated JSON (which DetectIsJson rejects) is still logged.
            if (trimmed.StartsWith('[') || trimmed.StartsWith('{'))
            {
                try
                {
                    var items = this.jsonSerializer.Deserialize<List<T>>(sourceString);

                    return isMultiple ? items : this.FirstOrDefault(items);
                }
                catch (Exception ex)
                {
                    this.logger.LogWarning(ex, "Could not read the OEmbed Picker value of property {PropertyAlias}.", propertyType.Alias);
                }
            }

            return isMultiple ? Enumerable.Empty<T>() : null;
        }
    }
}
